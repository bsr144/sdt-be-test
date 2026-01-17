
export interface RetryOptions {
  maxAttempts: number;
  delayMs: number;
  backoffMultiplier?: number;
  jitter?: boolean;
  maxDelay?: number;
  onRetry?: (error: Error, attempt: number) => void;
  shouldRetry?: (error: Error) => boolean;
}

export function exponentialBackoff(
  attempt: number,
  baseDelay: number,
  multiplier: number,
  jitterFactor: number = 0,
  maxDelay?: number
): number {
  let delay = baseDelay * Math.pow(multiplier, attempt);

  if (jitterFactor > 0) {
    const jitterRange = delay * jitterFactor;
    const jitter = (Math.random() * 2 - 1) * jitterRange;
    delay = delay + jitter;
  }

  if (maxDelay !== undefined && delay > maxDelay) {
    delay = maxDelay;
  }

  return Math.max(0, Math.round(delay));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function retry<T>(
  fn: () => Promise<T>,
  options: RetryOptions
): Promise<T> {
  const {
    maxAttempts,
    delayMs,
    backoffMultiplier = 1,
    jitter = false,
    maxDelay,
    onRetry,
    shouldRetry,
  } = options;

  let lastError: Error | undefined;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

  
      if (shouldRetry && !shouldRetry(lastError)) {
        throw lastError;
      }

  
      if (attempt + 1 >= maxAttempts) {
        throw lastError;
      }

  
      if (onRetry) {
        onRetry(lastError, attempt + 1);
      }

  
      let delay: number;
      if (jitter) {
    
        delay = exponentialBackoff(attempt, delayMs, backoffMultiplier, 0.5, maxDelay);
      } else {
        delay = exponentialBackoff(attempt, delayMs, backoffMultiplier, 0, maxDelay);
      }

  
      await sleep(delay);
    }
  }

  throw lastError || new Error('Retry failed');
}
