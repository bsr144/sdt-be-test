import Redis from 'ioredis';
import { v4 as uuidv4 } from 'uuid';

const LOCK_PREFIX = 'lock:';

const RELEASE_SCRIPT = `
  if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1])
  else
    return 0
  end
`;

const EXTEND_SCRIPT = `
  if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("pexpire", KEYS[1], ARGV[2])
  else
    return 0
  end
`;

export class RedisLock {
  private released = false;

  constructor(
    private readonly redis: Redis,
    private readonly key: string,
    private readonly token: string
  ) {}

  async release(): Promise<boolean> {
    if (this.released) {
      return false;
    }

    try {
      const result = await this.redis.eval(
        RELEASE_SCRIPT,
        1,
        this.key,
        this.token
      );
      this.released = result === 1;
      return this.released;
    } catch {
      return false;
    }
  }

  async extend(ttlMs: number): Promise<boolean> {
    if (this.released) {
      return false;
    }

    try {
      const result = await this.redis.eval(
        EXTEND_SCRIPT,
        1,
        this.key,
        this.token,
        ttlMs.toString()
      );
      return result === 1;
    } catch {
      return false;
    }
  }

  isHeld(): boolean {
    return !this.released;
  }

  getKey(): string {
    return this.key;
  }

  getToken(): string {
    return this.token;
  }
}

export class RedisLockManager {
  constructor(private readonly redis: Redis) {}

  async acquire(name: string, ttlMs: number): Promise<RedisLock | null> {
    const key = LOCK_PREFIX + name;
    const token = uuidv4();

    // Use SET NX PX for atomic acquire
    const result = await this.redis.set(key, token, 'PX', ttlMs, 'NX');

    if (result === 'OK') {
      return new RedisLock(this.redis, key, token);
    }

    return null;
  }

  async acquireWithRetry(
    name: string,
    ttlMs: number,
    maxRetries: number,
    retryDelayMs: number
  ): Promise<RedisLock | null> {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const lock = await this.acquire(name, ttlMs);
      if (lock) {
        return lock;
      }

      if (attempt < maxRetries) {
        await this.sleep(retryDelayMs);
      }
    }

    return null;
  }

  async isLocked(name: string): Promise<boolean> {
    const key = LOCK_PREFIX + name;
    const result = await this.redis.exists(key);
    return result === 1;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
