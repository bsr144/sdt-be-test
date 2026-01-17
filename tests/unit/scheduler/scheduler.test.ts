import { Scheduler, SchedulerOptions, ScheduledTask } from '@/scheduler';
import { Logger } from '@/pkg/logger';

describe('Scheduler', () => {
  let scheduler: Scheduler;
  let mockLogger: jest.Mocked<Logger>;

  beforeEach(() => {
    jest.useFakeTimers();

    mockLogger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
    } as unknown as jest.Mocked<Logger>;

    const options: SchedulerOptions = {
      logger: mockLogger,
    };

    scheduler = new Scheduler(options);
  });

  afterEach(() => {
    scheduler.stop();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  describe('schedule', () => {
    it('should schedule a task with cron expression', () => {
      const task = jest.fn().mockResolvedValue(undefined);

      scheduler.schedule('test-task', '*/5 * * * *', task);

      const tasks = scheduler.getTasks();
      expect(tasks).toHaveLength(1);
      expect(tasks[0].name).toBe('test-task');
      expect(tasks[0].cronExpression).toBe('*/5 * * * *');
    });

    it('should not allow duplicate task names', () => {
      const task = jest.fn();

      scheduler.schedule('test-task', '*/5 * * * *', task);

      expect(() => {
        scheduler.schedule('test-task', '*/10 * * * *', task);
      }).toThrow('Task with name "test-task" already exists');
    });

    it('should validate cron expression', () => {
      const task = jest.fn();

      expect(() => {
        scheduler.schedule('test-task', 'invalid-cron', task);
      }).toThrow();
    });
  });

  describe('unschedule', () => {
    it('should remove a scheduled task', () => {
      const task = jest.fn();
      scheduler.schedule('test-task', '*/5 * * * *', task);

      const result = scheduler.unschedule('test-task');

      expect(result).toBe(true);
      expect(scheduler.getTasks()).toHaveLength(0);
    });

    it('should return false for non-existent task', () => {
      const result = scheduler.unschedule('non-existent');

      expect(result).toBe(false);
    });
  });

  describe('start', () => {
    it('should start the scheduler', () => {
      scheduler.start();

      expect(scheduler.isRunning()).toBe(true);
      expect(mockLogger.info).toHaveBeenCalledWith('Scheduler started');
    });

    it('should not start if already running', () => {
      scheduler.start();
      scheduler.start();

      expect(mockLogger.info).toHaveBeenCalledTimes(1);
      expect(mockLogger.warn).toHaveBeenCalledWith('Scheduler is already running');
    });
  });

  describe('stop', () => {
    it('should stop the scheduler', () => {
      scheduler.start();
      scheduler.stop();

      expect(scheduler.isRunning()).toBe(false);
      expect(mockLogger.info).toHaveBeenCalledWith('Scheduler stopped');
    });

    it('should not stop if not running', () => {
      scheduler.stop();

      expect(mockLogger.warn).toHaveBeenCalledWith('Scheduler is not running');
    });
  });

  describe('task execution', () => {
    it('should execute task at scheduled time', async () => {
      const task = jest.fn().mockResolvedValue(undefined);

      // Schedule task for every minute
      scheduler.schedule('test-task', '* * * * *', task);
      scheduler.start();

      // Fast-forward to next minute
      jest.advanceTimersByTime(60000);

      // Allow microtasks to complete
      await Promise.resolve();

      expect(task).toHaveBeenCalled();
    });

    it('should log task execution', async () => {
      const task = jest.fn().mockResolvedValue(undefined);

      scheduler.schedule('test-task', '* * * * *', task);
      scheduler.start();

      jest.advanceTimersByTime(60000);
      await Promise.resolve();

      expect(mockLogger.debug).toHaveBeenCalledWith(
        'Task executed',
        expect.objectContaining({ task: 'test-task' })
      );
    });

    it('should handle task errors gracefully', async () => {
      const error = new Error('Task failed');
      const task = jest.fn().mockRejectedValue(error);

      scheduler.schedule('failing-task', '* * * * *', task);
      scheduler.start();

      jest.advanceTimersByTime(60000);
      await Promise.resolve();

      expect(mockLogger.error).toHaveBeenCalledWith(
        'Task execution failed',
        expect.objectContaining({
          task: 'failing-task',
          error: 'Task failed',
        })
      );
    });

    it('should continue executing other tasks after one fails', async () => {
      const failingTask = jest.fn().mockRejectedValue(new Error('Failed'));
      const successTask = jest.fn().mockResolvedValue(undefined);

      scheduler.schedule('failing-task', '* * * * *', failingTask);
      scheduler.schedule('success-task', '* * * * *', successTask);
      scheduler.start();

      jest.advanceTimersByTime(60000);
      await Promise.resolve();

      expect(successTask).toHaveBeenCalled();
    });
  });

  describe('runNow', () => {
    it('should run a task immediately', async () => {
      const task = jest.fn().mockResolvedValue(undefined);
      scheduler.schedule('test-task', '0 0 * * *', task);

      await scheduler.runNow('test-task');

      expect(task).toHaveBeenCalled();
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Running task immediately',
        { task: 'test-task' }
      );
    });

    it('should throw for non-existent task', async () => {
      await expect(scheduler.runNow('non-existent')).rejects.toThrow(
        'Task "non-existent" not found'
      );
    });
  });

  describe('getTaskInfo', () => {
    it('should return task information', () => {
      const task = jest.fn();
      scheduler.schedule('test-task', '*/5 * * * *', task);

      const info = scheduler.getTaskInfo('test-task');

      expect(info).toBeDefined();
      expect(info?.name).toBe('test-task');
      expect(info?.cronExpression).toBe('*/5 * * * *');
      expect(info?.lastRun).toBeUndefined();
      expect(info?.nextRun).toBeDefined();
    });

    it('should return undefined for non-existent task', () => {
      const info = scheduler.getTaskInfo('non-existent');

      expect(info).toBeUndefined();
    });
  });
});
