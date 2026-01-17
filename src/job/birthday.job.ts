import { BirthdayUsecase } from '../usecase/birthday';
import { Logger } from '../pkg/logger';

export interface BirthdayJobOptions {
  batchSize: number;
  maxRetries: number;
  retryDelayMs: number;
  lockTTLMs: number;
}

export interface JobRunResult {
  success: boolean;
  processed?: number;
  failed?: number;
  error?: string;
}

export interface RetryJobResult {
  success: boolean;
  retried?: number;
  stillFailed?: number;
  error?: string;
}

export class BirthdayJob {
  private readonly name = 'birthday-job';

  constructor(
    private readonly birthdayUsecase: BirthdayUsecase,
    private readonly logger: Logger,
    private readonly options: BirthdayJobOptions
  ) {}

  async run(): Promise<JobRunResult> {
    try {
      this.logger.info('Starting birthday job', {
        batchSize: this.options.batchSize,
      });

      const result = await this.birthdayUsecase.processScheduledMessages(
        this.options.batchSize
      );

      if (result.failed > 0) {
        this.logger.warn('Birthday job completed with failures', {
          processed: result.processed,
          failed: result.failed,
          errors: result.errors.map((e) => e.message),
        });
      } else {
        this.logger.info('Birthday job completed', {
          processed: result.processed,
          failed: result.failed,
        });
      }

      return {
        success: true,
        processed: result.processed,
        failed: result.failed,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      this.logger.error('Birthday job failed', {
        error: errorMessage,
      });

      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  async retryFailed(): Promise<RetryJobResult> {
    try {
      this.logger.info('Starting retry job', {
        maxRetries: this.options.maxRetries,
      });

      const result = await this.birthdayUsecase.retryFailedMessages(
        this.options.maxRetries
      );

      if (result.failed > 0) {
        this.logger.warn('Retry job completed with failures', {
          retried: result.processed,
          stillFailed: result.failed,
          errors: result.errors.map((e) => e.message),
        });
      } else {
        this.logger.info('Retry job completed', {
          retried: result.processed,
          stillFailed: result.failed,
        });
      }

      return {
        success: true,
        retried: result.processed,
        stillFailed: result.failed,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      this.logger.error('Retry job failed', {
        error: errorMessage,
      });

      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  getName(): string {
    return this.name;
  }

  getOptions(): BirthdayJobOptions {
    return { ...this.options };
  }
}
