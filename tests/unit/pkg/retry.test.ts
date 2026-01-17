import { retry, exponentialBackoff, RetryOptions } from '@/pkg/retry';

describe('Retry Utility', () => {
  describe('retry', () => {
    it('should return result on first success', async () => {
      const fn = jest.fn().mockResolvedValue('success');

      const result = await retry(fn, { maxAttempts: 3, delayMs: 10 });

      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should retry on failure and succeed', async () => {
      let attempts = 0;
      const fn = jest.fn().mockImplementation(async () => {
        attempts++;
        if (attempts < 3) {
          throw new Error('Fail');
        }
        return 'success';
      });

      const result = await retry(fn, { maxAttempts: 5, delayMs: 10 });

      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(3);
    });

    it('should throw after max attempts exceeded', async () => {
      const fn = jest.fn().mockRejectedValue(new Error('Always fails'));

      await expect(retry(fn, { maxAttempts: 3, delayMs: 10 })).rejects.toThrow('Always fails');

      expect(fn).toHaveBeenCalledTimes(3);
    });

    it('should use exponential backoff', async () => {
      const startTime = Date.now();
      const fn = jest.fn()
        .mockRejectedValueOnce(new Error('Fail 1'))
        .mockRejectedValueOnce(new Error('Fail 2'))
        .mockResolvedValue('success');

      await retry(fn, {
        maxAttempts: 5,
        delayMs: 50,
        backoffMultiplier: 2,
      });

      const elapsed = Date.now() - startTime;
      // First retry: 50ms, Second retry: 100ms = 150ms minimum
      expect(elapsed).toBeGreaterThanOrEqual(100);
    });

    it('should call onRetry callback', async () => {
      const onRetry = jest.fn();
      const fn = jest.fn()
        .mockRejectedValueOnce(new Error('Fail 1'))
        .mockResolvedValue('success');

      await retry(fn, {
        maxAttempts: 3,
        delayMs: 10,
        onRetry,
      });

      expect(onRetry).toHaveBeenCalledTimes(1);
      expect(onRetry).toHaveBeenCalledWith(expect.any(Error), 1);
    });

    it('should respect shouldRetry predicate', async () => {
      const fn = jest.fn().mockRejectedValue(new Error('Non-retryable'));

      await expect(
        retry(fn, {
          maxAttempts: 5,
          delayMs: 10,
          shouldRetry: (error) => !error.message.includes('Non-retryable'),
        })
      ).rejects.toThrow('Non-retryable');

      // Should only try once because shouldRetry returns false
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should retry when shouldRetry returns true', async () => {
      const fn = jest.fn()
        .mockRejectedValueOnce(new Error('Retryable error'))
        .mockResolvedValue('success');

      const result = await retry(fn, {
        maxAttempts: 3,
        delayMs: 10,
        shouldRetry: (error) => error.message.includes('Retryable'),
      });

      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('should add jitter when enabled', async () => {
      const delays: number[] = [];
      const originalSetTimeout = global.setTimeout;

      // Mock setTimeout to capture delays
      jest.spyOn(global, 'setTimeout').mockImplementation((cb: any, delay?: number) => {
        delays.push(delay || 0);
        cb();
        return 0 as any;
      });

      const fn = jest.fn()
        .mockRejectedValueOnce(new Error('Fail'))
        .mockResolvedValue('success');

      await retry(fn, {
        maxAttempts: 3,
        delayMs: 100,
        jitter: true,
      });

      jest.spyOn(global, 'setTimeout').mockRestore();

      // With jitter, delay should be between 50% and 150% of base delay
      expect(delays[0]).toBeGreaterThanOrEqual(50);
      expect(delays[0]).toBeLessThanOrEqual(150);
    });
  });

  describe('exponentialBackoff', () => {
    it('should calculate correct delay for each attempt', () => {
      expect(exponentialBackoff(0, 100, 2)).toBe(100);
      expect(exponentialBackoff(1, 100, 2)).toBe(200);
      expect(exponentialBackoff(2, 100, 2)).toBe(400);
      expect(exponentialBackoff(3, 100, 2)).toBe(800);
    });

    it('should respect maxDelay', () => {
      const delay = exponentialBackoff(10, 100, 2, 0, 1000);
      expect(delay).toBe(1000);
    });

    it('should add jitter when specified', () => {
      const delays = new Set<number>();

      // Generate multiple delays with jitter
      for (let i = 0; i < 10; i++) {
        delays.add(exponentialBackoff(2, 100, 2, 0.5));
      }

      // With jitter, we should get varying delays
      // Base delay for attempt 2 is 400ms, jitter 0.5 means range of 200-600ms
      const delayArray = Array.from(delays);
      delayArray.forEach(delay => {
        expect(delay).toBeGreaterThanOrEqual(200);
        expect(delay).toBeLessThanOrEqual(600);
      });
    });

    it('should return base delay when multiplier is 1', () => {
      expect(exponentialBackoff(0, 100, 1)).toBe(100);
      expect(exponentialBackoff(1, 100, 1)).toBe(100);
      expect(exponentialBackoff(5, 100, 1)).toBe(100);
    });
  });
});
