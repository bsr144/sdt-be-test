import Redis from 'ioredis-mock';
import { RedisQueue, Job } from '@/impl/redis/queue';

describe('RedisQueue', () => {
  let redis: InstanceType<typeof Redis>;
  let queue: RedisQueue;

  beforeEach(() => {
    redis = new Redis();
    queue = new RedisQueue(redis as any);
  });

  afterEach(async () => {
    await redis.flushall();
  });

  describe('enqueue', () => {
    it('should enqueue job with UUID', async () => {
      const jobId = await queue.enqueue('birthday', { userId: '123' });

      expect(jobId).toBeDefined();
      expect(jobId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      );
    });

    it('should store job in Redis list', async () => {
      await queue.enqueue('birthday', { userId: '123' });

      const length = await redis.llen('queue:birthday');
      expect(length).toBe(1);
    });

    it('should store job with payload', async () => {
      const payload = { userId: '123', email: 'test@example.com' };
      await queue.enqueue('birthday', payload);

      const raw = await redis.lindex('queue:birthday', 0);
      const job = JSON.parse(raw!) as Job<typeof payload>;

      expect(job.payload).toEqual(payload);
    });

    it('should set default maxRetry to 5', async () => {
      await queue.enqueue('birthday', { data: 'test' });

      const raw = await redis.lindex('queue:birthday', 0);
      const job = JSON.parse(raw!) as Job;

      expect(job.maxRetry).toBe(5);
    });

    it('should allow custom maxRetry', async () => {
      await queue.enqueue('birthday', { data: 'test' }, 10);

      const raw = await redis.lindex('queue:birthday', 0);
      const job = JSON.parse(raw!) as Job;

      expect(job.maxRetry).toBe(10);
    });

    it('should initialize attempts to 0', async () => {
      await queue.enqueue('birthday', { data: 'test' });

      const raw = await redis.lindex('queue:birthday', 0);
      const job = JSON.parse(raw!) as Job;

      expect(job.attempts).toBe(0);
    });
  });

  describe('dequeue', () => {
    it('should dequeue job from queue', async () => {
      await queue.enqueue('birthday', { userId: '123' });

      const job = await queue.dequeue<{ userId: string }>('birthday');

      expect(job).not.toBeNull();
      expect(job!.payload.userId).toBe('123');
    });

    it('should increment attempts on dequeue', async () => {
      await queue.enqueue('birthday', { data: 'test' });

      const job = await queue.dequeue('birthday');

      expect(job!.attempts).toBe(1);
    });

    it('should return null for empty queue', async () => {
      const job = await queue.dequeue('birthday');

      expect(job).toBeNull();
    });

    it('should move job to processing queue', async () => {
      await queue.enqueue('birthday', { data: 'test' });
      await queue.dequeue('birthday');

      const processingLength = await redis.llen('queue:birthday:processing');
      expect(processingLength).toBe(1);
    });

    it('should dequeue in FIFO order', async () => {
      await queue.enqueue('birthday', { order: 1 });
      await queue.enqueue('birthday', { order: 2 });
      await queue.enqueue('birthday', { order: 3 });

      const job1 = await queue.dequeue<{ order: number }>('birthday');
      const job2 = await queue.dequeue<{ order: number }>('birthday');
      const job3 = await queue.dequeue<{ order: number }>('birthday');

      expect(job1!.payload.order).toBe(1);
      expect(job2!.payload.order).toBe(2);
      expect(job3!.payload.order).toBe(3);
    });
  });

  describe('acknowledge', () => {
    it('should remove job from processing queue', async () => {
      await queue.enqueue('birthday', { data: 'test' });
      const job = await queue.dequeue('birthday');

      await queue.acknowledge('birthday', job!);

      const processingLength = await redis.llen('queue:birthday:processing');
      expect(processingLength).toBe(0);
    });
  });

  describe('reject', () => {
    it('should re-queue job if under max retries', async () => {
      await queue.enqueue('birthday', { data: 'test' }, 3);
      const job = await queue.dequeue('birthday');

      await queue.reject('birthday', job!, 'Failed');

      const mainLength = await queue.length('birthday');
      expect(mainLength).toBe(1);
    });

    it('should move to dead letter queue after max retries', async () => {
      await queue.enqueue('birthday', { data: 'test' }, 1);

      // Dequeue and reject once (maxRetry = 1)
      const job = await queue.dequeue('birthday');
      await queue.reject('birthday', job!, 'Failed');

      // Should be in dead letter, not main queue
      const mainLength = await queue.length('birthday');
      const deadLength = await queue.deadLetterLength('birthday');

      expect(mainLength).toBe(0);
      expect(deadLength).toBe(1);
    });

    it('should store error message in job', async () => {
      await queue.enqueue('birthday', { data: 'test' }, 1);
      const job = await queue.dequeue('birthday');
      await queue.reject('birthday', job!, 'Connection timeout');

      const deadJobs = await queue.getDeadLetterJobs<{ data: string }>('birthday');

      expect(deadJobs[0].error).toBe('Connection timeout');
    });
  });

  describe('length', () => {
    it('should return 0 for empty queue', async () => {
      const length = await queue.length('birthday');

      expect(length).toBe(0);
    });

    it('should return correct queue length', async () => {
      await queue.enqueue('birthday', { data: 1 });
      await queue.enqueue('birthday', { data: 2 });
      await queue.enqueue('birthday', { data: 3 });

      const length = await queue.length('birthday');

      expect(length).toBe(3);
    });
  });

  describe('processingLength', () => {
    it('should return number of jobs being processed', async () => {
      await queue.enqueue('birthday', { data: 1 });
      await queue.enqueue('birthday', { data: 2 });

      await queue.dequeue('birthday');
      await queue.dequeue('birthday');

      const processingLength = await queue.processingLength('birthday');

      expect(processingLength).toBe(2);
    });
  });

  describe('deadLetterLength', () => {
    it('should return number of dead letter jobs', async () => {
      await queue.enqueue('birthday', { data: 'test' }, 1);
      const job = await queue.dequeue('birthday');
      await queue.reject('birthday', job!, 'Failed');

      const deadLength = await queue.deadLetterLength('birthday');

      expect(deadLength).toBe(1);
    });
  });

  describe('clear', () => {
    it('should clear all queues', async () => {
      await queue.enqueue('birthday', { data: 1 });
      await queue.enqueue('birthday', { data: 2 });
      const job = await queue.dequeue('birthday');
      await queue.reject('birthday', job!, 'Failed');

      await queue.clear('birthday');

      expect(await queue.length('birthday')).toBe(0);
      expect(await queue.processingLength('birthday')).toBe(0);
      expect(await queue.deadLetterLength('birthday')).toBe(0);
    });
  });

  describe('getDeadLetterJobs', () => {
    it('should return all dead letter jobs', async () => {
      // Create and fail multiple jobs
      await queue.enqueue('birthday', { userId: '1' }, 1);
      await queue.enqueue('birthday', { userId: '2' }, 1);

      const job1 = await queue.dequeue('birthday');
      await queue.reject('birthday', job1!, 'Error 1');

      const job2 = await queue.dequeue('birthday');
      await queue.reject('birthday', job2!, 'Error 2');

      const deadJobs = await queue.getDeadLetterJobs<{ userId: string }>('birthday');

      expect(deadJobs).toHaveLength(2);
    });
  });

  describe('retryDeadLetter', () => {
    it('should move job from dead letter back to main queue', async () => {
      await queue.enqueue('birthday', { data: 'test' }, 1);
      const job = await queue.dequeue('birthday');
      await queue.reject('birthday', job!, 'Failed');

      // Get dead letter job
      const deadJobs = await queue.getDeadLetterJobs('birthday');

      await queue.retryDeadLetter('birthday', deadJobs[0]);

      expect(await queue.length('birthday')).toBe(1);
      expect(await queue.deadLetterLength('birthday')).toBe(0);
    });
  });
});
