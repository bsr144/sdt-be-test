import { BirthdayMessage, MessageStatus } from '@/entity/birthday_message.entity';

describe('BirthdayMessage Entity', () => {
  describe('constructor', () => {
    it('should create message with default pending status', () => {
      const message = new BirthdayMessage();
      message.userId = 'user-123';
      message.scheduledFor = new Date('2024-01-15T14:00:00Z');

      expect(message.userId).toBe('user-123');
      expect(message.status).toBe(MessageStatus.PENDING);
    });

    it('should allow setting all fields', () => {
      const message = new BirthdayMessage();
      message.id = '123e4567-e89b-12d3-a456-426614174000';
      message.userId = 'user-123';
      message.scheduledFor = new Date('2024-01-15T14:00:00Z');
      message.status = MessageStatus.SENT;
      message.attempts = 2;
      message.lastAttemptAt = new Date('2024-01-15T14:05:00Z');
      message.sentAt = new Date('2024-01-15T14:05:00Z');
      message.error = null;

      expect(message.id).toBe('123e4567-e89b-12d3-a456-426614174000');
      expect(message.userId).toBe('user-123');
      expect(message.status).toBe(MessageStatus.SENT);
      expect(message.attempts).toBe(2);
      expect(message.sentAt).toBeDefined();
    });
  });

  describe('MessageStatus enum', () => {
    it('should have all required statuses', () => {
      expect(MessageStatus.PENDING).toBe('pending');
      expect(MessageStatus.PROCESSING).toBe('processing');
      expect(MessageStatus.SENT).toBe('sent');
      expect(MessageStatus.FAILED).toBe('failed');
    });
  });

  describe('incrementAttempts', () => {
    it('should increment attempts by 1', () => {
      const message = new BirthdayMessage();
      message.attempts = 0;

      message.incrementAttempts();
      expect(message.attempts).toBe(1);

      message.incrementAttempts();
      expect(message.attempts).toBe(2);
    });

    it('should set lastAttemptAt to current time', () => {
      const message = new BirthdayMessage();
      message.attempts = 0;

      const before = new Date();
      message.incrementAttempts();
      const after = new Date();

      expect(message.lastAttemptAt).toBeDefined();
      expect(message.lastAttemptAt!.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(message.lastAttemptAt!.getTime()).toBeLessThanOrEqual(after.getTime());
    });
  });

  describe('isPending', () => {
    it('should return true for pending status', () => {
      const message = new BirthdayMessage();
      message.status = MessageStatus.PENDING;

      expect(message.isPending()).toBe(true);
    });

    it('should return false for other statuses', () => {
      const message = new BirthdayMessage();

      message.status = MessageStatus.PROCESSING;
      expect(message.isPending()).toBe(false);

      message.status = MessageStatus.SENT;
      expect(message.isPending()).toBe(false);

      message.status = MessageStatus.FAILED;
      expect(message.isPending()).toBe(false);
    });
  });

  describe('isProcessing', () => {
    it('should return true for processing status', () => {
      const message = new BirthdayMessage();
      message.status = MessageStatus.PROCESSING;

      expect(message.isProcessing()).toBe(true);
    });

    it('should return false for other statuses', () => {
      const message = new BirthdayMessage();

      message.status = MessageStatus.PENDING;
      expect(message.isProcessing()).toBe(false);

      message.status = MessageStatus.SENT;
      expect(message.isProcessing()).toBe(false);
    });
  });

  describe('isSent', () => {
    it('should return true for sent status', () => {
      const message = new BirthdayMessage();
      message.status = MessageStatus.SENT;

      expect(message.isSent()).toBe(true);
    });

    it('should return false for other statuses', () => {
      const message = new BirthdayMessage();

      message.status = MessageStatus.PENDING;
      expect(message.isSent()).toBe(false);

      message.status = MessageStatus.PROCESSING;
      expect(message.isSent()).toBe(false);
    });
  });

  describe('isFailed', () => {
    it('should return true for failed status', () => {
      const message = new BirthdayMessage();
      message.status = MessageStatus.FAILED;

      expect(message.isFailed()).toBe(true);
    });

    it('should return false for other statuses', () => {
      const message = new BirthdayMessage();

      message.status = MessageStatus.PENDING;
      expect(message.isFailed()).toBe(false);
    });
  });

  describe('markAsSent', () => {
    it('should set status to SENT', () => {
      const message = new BirthdayMessage();
      message.status = MessageStatus.PROCESSING;

      message.markAsSent();

      expect(message.status).toBe(MessageStatus.SENT);
    });

    it('should set sentAt to current time', () => {
      const message = new BirthdayMessage();

      const before = new Date();
      message.markAsSent();
      const after = new Date();

      expect(message.sentAt).toBeDefined();
      expect(message.sentAt!.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(message.sentAt!.getTime()).toBeLessThanOrEqual(after.getTime());
    });

    it('should clear error', () => {
      const message = new BirthdayMessage();
      message.error = 'Previous error';

      message.markAsSent();

      expect(message.error).toBeNull();
    });
  });

  describe('markAsFailed', () => {
    it('should set status to FAILED', () => {
      const message = new BirthdayMessage();

      message.markAsFailed('Connection timeout');

      expect(message.status).toBe(MessageStatus.FAILED);
    });

    it('should set error message', () => {
      const message = new BirthdayMessage();

      message.markAsFailed('Connection timeout');

      expect(message.error).toBe('Connection timeout');
    });
  });

  describe('markAsProcessing', () => {
    it('should set status to PROCESSING', () => {
      const message = new BirthdayMessage();
      message.status = MessageStatus.PENDING;

      message.markAsProcessing();

      expect(message.status).toBe(MessageStatus.PROCESSING);
    });
  });

  describe('canRetry', () => {
    it('should return true if attempts less than max', () => {
      const message = new BirthdayMessage();
      message.attempts = 2;

      expect(message.canRetry(3)).toBe(true);
      expect(message.canRetry(5)).toBe(true);
    });

    it('should return false if attempts equal or greater than max', () => {
      const message = new BirthdayMessage();
      message.attempts = 3;

      expect(message.canRetry(3)).toBe(false);
      expect(message.canRetry(2)).toBe(false);
    });
  });

  describe('toJSON', () => {
    it('should serialize message to JSON', () => {
      const message = new BirthdayMessage();
      message.id = '123e4567-e89b-12d3-a456-426614174000';
      message.userId = 'user-123';
      message.scheduledFor = new Date('2024-01-15T14:00:00Z');
      message.status = MessageStatus.PENDING;
      message.attempts = 0;
      message.createdAt = new Date('2024-01-01');
      message.updatedAt = new Date('2024-01-01');

      const json = message.toJSON();

      expect(json).toEqual({
        id: '123e4567-e89b-12d3-a456-426614174000',
        userId: 'user-123',
        scheduledFor: expect.any(String),
        status: 'pending',
        attempts: 0,
        lastAttemptAt: null,
        sentAt: null,
        error: null,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });
    });
  });
});
