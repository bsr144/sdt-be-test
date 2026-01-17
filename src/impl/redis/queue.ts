import Redis from 'ioredis';
import { v4 as uuidv4 } from 'uuid';

const QUEUE_PREFIX = 'queue:';
const PROCESSING_SUFFIX = ':processing';
const DEAD_LETTER_SUFFIX = ':dead';

export interface Job<T = unknown> {
  id: string;
  payload: T;
  attempts: number;
  maxRetry: number;
  createdAt: string;
  error?: string;
}

export class RedisQueue {
  constructor(private readonly redis: Redis) {}

  private queueKey(name: string): string {
    return QUEUE_PREFIX + name;
  }

  private processingKey(name: string): string {
    return QUEUE_PREFIX + name + PROCESSING_SUFFIX;
  }

  private deadLetterKey(name: string): string {
    return QUEUE_PREFIX + name + DEAD_LETTER_SUFFIX;
  }

  async enqueue<T>(queueName: string, payload: T, maxRetry = 5): Promise<string> {
    const job: Job<T> = {
      id: uuidv4(),
      payload,
      attempts: 0,
      maxRetry,
      createdAt: new Date().toISOString(),
    };

    // Use lpush so rpoplpush gives FIFO order (pop from right = oldest)
    await this.redis.lpush(this.queueKey(queueName), JSON.stringify(job));
    return job.id;
  }

  async dequeue<T>(queueName: string): Promise<Job<T> | null> {
    const queueKey = this.queueKey(queueName);
    const processingKey = this.processingKey(queueName);

    // Move from main queue to processing queue (atomic)
    const raw = await this.redis.rpoplpush(queueKey, processingKey);
    if (!raw) {
      return null;
    }

    const job = JSON.parse(raw) as Job<T>;
    job.attempts++;

    // Update the job in processing queue with incremented attempts
    await this.redis.lset(processingKey, 0, JSON.stringify(job));

    return job;
  }

  async acknowledge<T>(queueName: string, job: Job<T>): Promise<void> {
    const processingKey = this.processingKey(queueName);
    await this.redis.lrem(processingKey, 1, JSON.stringify(job));
  }

  async reject<T>(queueName: string, job: Job<T>, error: string): Promise<void> {
    const processingKey = this.processingKey(queueName);

    // Remove from processing queue
    // We need to find and remove the job - use a marker approach
    const processingJobs = await this.redis.lrange(processingKey, 0, -1);
    for (const raw of processingJobs) {
      const parsed = JSON.parse(raw) as Job<T>;
      if (parsed.id === job.id) {
        await this.redis.lrem(processingKey, 1, raw);
        break;
      }
    }

    // Update job with error
    job.error = error;

    if (job.attempts >= job.maxRetry) {
      // Move to dead letter queue
      await this.redis.rpush(this.deadLetterKey(queueName), JSON.stringify(job));
    } else {
      // Re-queue for retry (use lpush for FIFO consistency)
      await this.redis.lpush(this.queueKey(queueName), JSON.stringify(job));
    }
  }

  async length(queueName: string): Promise<number> {
    return this.redis.llen(this.queueKey(queueName));
  }

  async processingLength(queueName: string): Promise<number> {
    return this.redis.llen(this.processingKey(queueName));
  }

  async deadLetterLength(queueName: string): Promise<number> {
    return this.redis.llen(this.deadLetterKey(queueName));
  }

  async getDeadLetterJobs<T>(queueName: string): Promise<Job<T>[]> {
    const raw = await this.redis.lrange(this.deadLetterKey(queueName), 0, -1);
    return raw.map((r) => JSON.parse(r) as Job<T>);
  }

  async retryDeadLetter<T>(queueName: string, job: Job<T>): Promise<void> {
    const deadLetterKey = this.deadLetterKey(queueName);

    // Find and remove from dead letter
    const deadJobs = await this.redis.lrange(deadLetterKey, 0, -1);
    for (const raw of deadJobs) {
      const parsed = JSON.parse(raw) as Job<T>;
      if (parsed.id === job.id) {
        await this.redis.lrem(deadLetterKey, 1, raw);
        break;
      }
    }

    // Reset attempts and error, then re-queue (use lpush for FIFO)
    job.attempts = 0;
    delete job.error;
    await this.redis.lpush(this.queueKey(queueName), JSON.stringify(job));
  }

  async clear(queueName: string): Promise<void> {
    const pipeline = this.redis.pipeline();
    pipeline.del(this.queueKey(queueName));
    pipeline.del(this.processingKey(queueName));
    pipeline.del(this.deadLetterKey(queueName));
    await pipeline.exec();
  }

  async stats(queueName: string): Promise<{
    pending: number;
    processing: number;
    deadLetter: number;
  }> {
    const [pending, processing, deadLetter] = await Promise.all([
      this.length(queueName),
      this.processingLength(queueName),
      this.deadLetterLength(queueName),
    ]);

    return { pending, processing, deadLetter };
  }
}
