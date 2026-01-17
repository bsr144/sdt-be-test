export class RedisCacheError extends Error {
  constructor(message: string, public readonly cause?: Error) {
    super(message);
    this.name = 'RedisCacheError';
    Object.setPrototypeOf(this, RedisCacheError.prototype);
  }
}

export class RedisLockError extends Error {
  constructor(message: string, public readonly cause?: Error) {
    super(message);
    this.name = 'RedisLockError';
    Object.setPrototypeOf(this, RedisLockError.prototype);
  }
}

export class RedisQueueError extends Error {
  constructor(message: string, public readonly cause?: Error) {
    super(message);
    this.name = 'RedisQueueError';
    Object.setPrototypeOf(this, RedisQueueError.prototype);
  }
}

export const ErrLockNotAcquired = new RedisLockError('Lock not acquired');
export const ErrLockNotHeld = new RedisLockError('Lock not held');
export const ErrCacheMiss = new RedisCacheError('Cache miss');
