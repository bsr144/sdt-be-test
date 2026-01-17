import { Logger } from '../pkg/logger';

export interface SchedulerOptions {
  logger?: Logger;
}

export interface ScheduledTask {
  name: string;
  cronExpression: string;
  lastRun?: Date;
  nextRun?: Date;
}

interface InternalTask extends ScheduledTask {
  handler: () => Promise<void>;
  intervalId?: ReturnType<typeof setInterval>;
}

function parseCronToInterval(expression: string): number {
  const parts = expression.split(' ');

  if (parts.length !== 5) {
    throw new Error(`Invalid cron expression: ${expression}. Expected 5 parts.`);
  }

  const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;

  for (const part of parts) {
    if (!/^(\*|(\*\/\d+)|\d+(-\d+)?(,\d+(-\d+)?)*)$/.test(part)) {
      throw new Error(`Invalid cron part: ${part}`);
    }
  }

  if (minute === '*' && hour === '*') {
    return 60 * 1000;
  }

  if (minute.startsWith('*/')) {
    const interval = parseInt(minute.slice(2), 10);
    return interval * 60 * 1000;
  }

  if (/^\d+$/.test(minute) && hour === '*') {
    return 60 * 60 * 1000;
  }

  if (hour.startsWith('*/')) {
    const interval = parseInt(hour.slice(2), 10);
    return interval * 60 * 60 * 1000;
  }

  if (/^\d+$/.test(minute) && /^\d+$/.test(hour) && dayOfMonth === '*') {
    return 24 * 60 * 60 * 1000;
  }

  return 60 * 1000;
}

function getNextRunTime(expression: string): Date {
  const interval = parseCronToInterval(expression);
  const now = new Date();
  return new Date(now.getTime() + interval);
}

export class Scheduler {
  private tasks: Map<string, InternalTask> = new Map();
  private running: boolean = false;
  private logger?: Logger;
  private checkInterval?: ReturnType<typeof setInterval>;

  constructor(options: SchedulerOptions = {}) {
    this.logger = options.logger;
  }

  schedule(name: string, cronExpression: string, handler: () => Promise<void>): void {
    if (this.tasks.has(name)) {
      throw new Error(`Task with name "${name}" already exists`);
    }

    parseCronToInterval(cronExpression);

    const task: InternalTask = {
      name,
      cronExpression,
      handler,
      nextRun: getNextRunTime(cronExpression),
    };

    this.tasks.set(name, task);

    this.logger?.debug('Task scheduled', {
      name,
      cronExpression,
      nextRun: task.nextRun?.toISOString(),
    });
  }

  unschedule(name: string): boolean {
    const task = this.tasks.get(name);

    if (!task) {
      return false;
    }

    if (task.intervalId) {
      clearInterval(task.intervalId);
    }

    this.tasks.delete(name);
    this.logger?.debug('Task unscheduled', { name });

    return true;
  }

  start(): void {
    if (this.running) {
      this.logger?.warn('Scheduler is already running');
      return;
    }

    this.running = true;
    this.logger?.info('Scheduler started');

    for (const [name, task] of this.tasks) {
      const interval = parseCronToInterval(task.cronExpression);

      task.intervalId = setInterval(async () => {
        await this.executeTask(task);
      }, interval);
    }
  }

  stop(): void {
    if (!this.running) {
      this.logger?.warn('Scheduler is not running');
      return;
    }

    for (const task of this.tasks.values()) {
      if (task.intervalId) {
        clearInterval(task.intervalId);
        task.intervalId = undefined;
      }
    }

    this.running = false;
    this.logger?.info('Scheduler stopped');
  }

  isRunning(): boolean {
    return this.running;
  }

  getTasks(): ScheduledTask[] {
    return Array.from(this.tasks.values()).map(({ name, cronExpression, lastRun, nextRun }) => ({
      name,
      cronExpression,
      lastRun,
      nextRun,
    }));
  }

  getTaskInfo(name: string): ScheduledTask | undefined {
    const task = this.tasks.get(name);

    if (!task) {
      return undefined;
    }

    return {
      name: task.name,
      cronExpression: task.cronExpression,
      lastRun: task.lastRun,
      nextRun: task.nextRun,
    };
  }

  async runNow(name: string): Promise<void> {
    const task = this.tasks.get(name);

    if (!task) {
      throw new Error(`Task "${name}" not found`);
    }

    this.logger?.info('Running task immediately', { task: name });
    await this.executeTask(task);
  }

  private async executeTask(task: InternalTask): Promise<void> {
    try {
      await task.handler();

      task.lastRun = new Date();
      task.nextRun = getNextRunTime(task.cronExpression);

      this.logger?.debug('Task executed', {
        task: task.name,
        lastRun: task.lastRun.toISOString(),
        nextRun: task.nextRun.toISOString(),
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      this.logger?.error('Task execution failed', {
        task: task.name,
        error: errorMessage,
      });
    }
  }
}
