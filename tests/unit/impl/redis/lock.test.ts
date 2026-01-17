import Redis from 'ioredis-mock';
import { RedisLockManager, RedisLock } from '@/impl/redis/lock';

describe('RedisLockManager', () => {
  let redis: InstanceType<typeof Redis>;
  let lockManager: RedisLockManager;

  beforeEach(() => {
    redis = new Redis();
    lockManager = new RedisLockManager(redis as any);
  });

  afterEach(async () => {
    await redis.flushall();
  });

  describe('acquire', () => {
    it('should acquire lock successfully', async () => {
      const lock = await lockManager.acquire('resource:1', 10000);

      expect(lock).not.toBeNull();
      expect(lock).toBeInstanceOf(RedisLock);
    });

    it('should set lock key in Redis', async () => {
      await lockManager.acquire('resource:1', 10000);

      const value = await redis.get('lock:resource:1');
      expect(value).not.toBeNull();
    });

    it('should fail to acquire already held lock', async () => {
      await lockManager.acquire('resource:1', 10000);

      const secondLock = await lockManager.acquire('resource:1', 10000);

      expect(secondLock).toBeNull();
    });

    it('should allow acquiring different locks', async () => {
      const lock1 = await lockManager.acquire('resource:1', 10000);
      const lock2 = await lockManager.acquire('resource:2', 10000);

      expect(lock1).not.toBeNull();
      expect(lock2).not.toBeNull();
    });
  });

  describe('release', () => {
    it('should release lock successfully', async () => {
      const lock = await lockManager.acquire('resource:1', 10000);

      const released = await lock!.release();

      expect(released).toBe(true);
    });

    it('should remove lock key from Redis after release', async () => {
      const lock = await lockManager.acquire('resource:1', 10000);
      await lock!.release();

      const value = await redis.get('lock:resource:1');
      expect(value).toBeNull();
    });

    it('should allow re-acquiring after release', async () => {
      const lock1 = await lockManager.acquire('resource:1', 10000);
      await lock1!.release();

      const lock2 = await lockManager.acquire('resource:1', 10000);

      expect(lock2).not.toBeNull();
    });

    it('should return false if lock token does not match', async () => {
      const lock = await lockManager.acquire('resource:1', 10000);

      // Manually overwrite the lock with a different token
      await redis.set('lock:resource:1', 'different-token');

      const released = await lock!.release();

      expect(released).toBe(false);
    });

    it('should return false if lock already released', async () => {
      const lock = await lockManager.acquire('resource:1', 10000);
      await lock!.release();

      const releasedAgain = await lock!.release();

      expect(releasedAgain).toBe(false);
    });
  });

  describe('extend', () => {
    it('should extend lock TTL', async () => {
      const lock = await lockManager.acquire('resource:1', 1000);

      const extended = await lock!.extend(5000);

      expect(extended).toBe(true);
    });

    it('should not extend if lock not held', async () => {
      const lock = await lockManager.acquire('resource:1', 1000);
      await lock!.release();

      const extended = await lock!.extend(5000);

      expect(extended).toBe(false);
    });

    it('should not extend if token does not match', async () => {
      const lock = await lockManager.acquire('resource:1', 1000);

      // Overwrite with different token
      await redis.set('lock:resource:1', 'different-token');

      const extended = await lock!.extend(5000);

      expect(extended).toBe(false);
    });
  });

  describe('acquireWithRetry', () => {
    it('should acquire immediately if lock is available', async () => {
      const lock = await lockManager.acquireWithRetry('resource:1', 1000, 3, 100);

      expect(lock).not.toBeNull();
    });

    it('should retry and acquire after lock is released', async () => {
      const lock1 = await lockManager.acquire('resource:1', 1000);

      // Release after 50ms
      setTimeout(async () => {
        await lock1!.release();
      }, 50);

      const lock2 = await lockManager.acquireWithRetry('resource:1', 1000, 5, 30);

      expect(lock2).not.toBeNull();
    });

    it('should return null after max retries exceeded', async () => {
      await lockManager.acquire('resource:1', 10000);

      const lock = await lockManager.acquireWithRetry('resource:1', 1000, 2, 10);

      expect(lock).toBeNull();
    });
  });

  describe('isHeld', () => {
    it('should return true when lock is held', async () => {
      const lock = await lockManager.acquire('resource:1', 10000);

      expect(lock!.isHeld()).toBe(true);
    });

    it('should return false after lock is released', async () => {
      const lock = await lockManager.acquire('resource:1', 10000);
      await lock!.release();

      expect(lock!.isHeld()).toBe(false);
    });
  });
});
