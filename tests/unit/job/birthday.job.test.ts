import { BirthdayJob, BirthdayJobOptions } from '@/job/birthday.job';
import { BirthdayUsecase } from '@/usecase/birthday';
import { Logger } from '@/pkg/logger';

describe('BirthdayJob', () => {
  let mockBirthdayUsecase: jest.Mocked<BirthdayUsecase>;
  let mockLogger: jest.Mocked<Logger>;
  let job: BirthdayJob;

  beforeEach(() => {
    mockBirthdayUsecase = {
      scheduleMessage: jest.fn(),
      rescheduleMessage: jest.fn(),
      cancelMessage: jest.fn(),
      processDueMessages: jest.fn(),
      processScheduledMessages: jest.fn(),
      retryFailedMessages: jest.fn(),
      recoverMissedMessages: jest.fn(),
    };

    mockLogger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
    } as unknown as jest.Mocked<Logger>;

    const options: BirthdayJobOptions = {
      batchSize: 100,
      maxRetries: 3,
      retryDelayMs: 1000,
      lockTTLMs: 30000,
    };

    job = new BirthdayJob(mockBirthdayUsecase, mockLogger, options);
  });

  describe('run', () => {
    it('should process scheduled messages successfully', async () => {
      mockBirthdayUsecase.processScheduledMessages.mockResolvedValue({
        processed: 5,
        succeeded: 5,
        failed: 0,
        errors: [],
      });

      const result = await job.run();

      expect(result.success).toBe(true);
      expect(result.processed).toBe(5);
      expect(result.failed).toBe(0);
      expect(mockBirthdayUsecase.processScheduledMessages).toHaveBeenCalledWith(100);
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Birthday job completed',
        expect.objectContaining({ processed: 5, failed: 0 })
      );
    });

    it('should report failed messages', async () => {
      mockBirthdayUsecase.processScheduledMessages.mockResolvedValue({
        processed: 3,
        succeeded: 1,
        failed: 2,
        errors: [new Error('Email failed'), new Error('Email failed')],
      });

      const result = await job.run();

      expect(result.success).toBe(true);
      expect(result.processed).toBe(3);
      expect(result.failed).toBe(2);
      expect(mockLogger.warn).toHaveBeenCalledWith(
        'Birthday job completed with failures',
        expect.objectContaining({ processed: 3, failed: 2 })
      );
    });

    it('should handle errors gracefully', async () => {
      const error = new Error('Database connection failed');
      mockBirthdayUsecase.processScheduledMessages.mockRejectedValue(error);

      const result = await job.run();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Database connection failed');
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Birthday job failed',
        expect.objectContaining({ error: 'Database connection failed' })
      );
    });

    it('should use configured batch size', async () => {
      const customOptions: BirthdayJobOptions = {
        batchSize: 50,
        maxRetries: 3,
        retryDelayMs: 1000,
        lockTTLMs: 30000,
      };
      const customJob = new BirthdayJob(mockBirthdayUsecase, mockLogger, customOptions);

      mockBirthdayUsecase.processScheduledMessages.mockResolvedValue({
        processed: 10,
        succeeded: 10,
        failed: 0,
        errors: [],
      });

      await customJob.run();

      expect(mockBirthdayUsecase.processScheduledMessages).toHaveBeenCalledWith(50);
    });
  });

  describe('retryFailed', () => {
    it('should retry failed messages successfully', async () => {
      mockBirthdayUsecase.retryFailedMessages.mockResolvedValue({
        processed: 3,
        succeeded: 3,
        failed: 0,
        errors: [],
      });

      const result = await job.retryFailed();

      expect(result.success).toBe(true);
      expect(result.retried).toBe(3);
      expect(result.stillFailed).toBe(0);
      expect(mockBirthdayUsecase.retryFailedMessages).toHaveBeenCalledWith(3);
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Retry job completed',
        expect.objectContaining({ retried: 3, stillFailed: 0 })
      );
    });

    it('should report still failed messages', async () => {
      mockBirthdayUsecase.retryFailedMessages.mockResolvedValue({
        processed: 2,
        succeeded: 1,
        failed: 1,
        errors: [new Error('Still failing')],
      });

      const result = await job.retryFailed();

      expect(result.success).toBe(true);
      expect(result.retried).toBe(2);
      expect(result.stillFailed).toBe(1);
      expect(mockLogger.warn).toHaveBeenCalledWith(
        'Retry job completed with failures',
        expect.objectContaining({ retried: 2, stillFailed: 1 })
      );
    });

    it('should handle retry errors gracefully', async () => {
      const error = new Error('Redis unavailable');
      mockBirthdayUsecase.retryFailedMessages.mockRejectedValue(error);

      const result = await job.retryFailed();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Redis unavailable');
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Retry job failed',
        expect.objectContaining({ error: 'Redis unavailable' })
      );
    });

    it('should use configured max retries', async () => {
      const customOptions: BirthdayJobOptions = {
        batchSize: 100,
        maxRetries: 5,
        retryDelayMs: 1000,
        lockTTLMs: 30000,
      };
      const customJob = new BirthdayJob(mockBirthdayUsecase, mockLogger, customOptions);

      mockBirthdayUsecase.retryFailedMessages.mockResolvedValue({
        processed: 0,
        succeeded: 0,
        failed: 0,
        errors: [],
      });

      await customJob.retryFailed();

      expect(mockBirthdayUsecase.retryFailedMessages).toHaveBeenCalledWith(5);
    });
  });

  describe('getName', () => {
    it('should return job name', () => {
      expect(job.getName()).toBe('birthday-job');
    });
  });

  describe('getOptions', () => {
    it('should return job options', () => {
      const options = job.getOptions();

      expect(options.batchSize).toBe(100);
      expect(options.maxRetries).toBe(3);
      expect(options.retryDelayMs).toBe(1000);
      expect(options.lockTTLMs).toBe(30000);
    });
  });
});
