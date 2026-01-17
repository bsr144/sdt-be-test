import { User } from '../../entity/user.entity';
import { BirthdayMessage, MessageStatus } from '../../entity/birthday_message.entity';
import { BirthdayMessageRepository } from '../../repository/birthday_message.repository';
import { UserRepository } from '../../repository/user.repository';
import { EmailService } from '../email';
import { calculateScheduledTime } from '../../pkg/timezone';
import { Logger } from '../../pkg/logger';

export interface Lock {
  release(): Promise<boolean>;
}

export interface LockManager {
  acquire(resource: string, ttlMs: number): Promise<Lock | null>;
}

export interface ProcessingResult {
  processed: number;
  succeeded: number;
  failed: number;
  errors: Error[];
}

export interface BirthdayUsecase {
  scheduleMessage(user: User): Promise<void>;
  rescheduleMessage(user: User): Promise<void>;
  cancelMessage(userId: string): Promise<void>;
  processDueMessages(): Promise<ProcessingResult>;
  processScheduledMessages(batchSize: number): Promise<ProcessingResult>;
  retryFailedMessages(maxRetries: number): Promise<ProcessingResult>;
  recoverMissedMessages(): Promise<BirthdayMessage[]>;
}

const LOCK_TTL_MS = 60000; // 1 minute
const MAX_ATTEMPTS = 3;

class BirthdayUsecaseImpl implements BirthdayUsecase {
  constructor(
    private messageRepo: BirthdayMessageRepository,
    private userRepo: UserRepository,
    private emailService: EmailService,
    private lockManager: LockManager,
    private logger?: Logger
  ) {}

  async scheduleMessage(user: User): Promise<void> {
    const currentYear = new Date().getFullYear();

    // Check if message already scheduled for this year
    const existingMessage = await this.messageRepo.findByUserIdAndYear(user.id, currentYear);
    if (existingMessage) {
      this.logger?.info('Message already scheduled for user this year', {
        userId: user.id,
        messageId: existingMessage.id,
      });
      return;
    }

    // Calculate scheduled time (9 AM in user's timezone on their birthday)
    const scheduledFor = calculateScheduledTime(user.birthday, user.location);

    // Create message
    const message = await this.messageRepo.create({
      userId: user.id,
      scheduledFor,
      status: MessageStatus.PENDING,
    });

    this.logger?.info('Birthday message scheduled', {
      userId: user.id,
      messageId: message.id,
      scheduledFor: scheduledFor.toISOString(),
    });
  }

  async rescheduleMessage(user: User): Promise<void> {
    // Delete existing messages for user
    await this.messageRepo.deleteByUserId(user.id);

    this.logger?.info('Deleted existing messages for user', { userId: user.id });

    // Schedule new message
    await this.scheduleMessage(user);
  }

  async cancelMessage(userId: string): Promise<void> {
    await this.messageRepo.deleteByUserId(userId);
    this.logger?.info('Cancelled all messages for user', { userId });
  }

  async processDueMessages(): Promise<ProcessingResult> {
    return this.processScheduledMessages(100); // Default batch size
  }

  async processScheduledMessages(batchSize: number): Promise<ProcessingResult> {
    const result: ProcessingResult = {
      processed: 0,
      succeeded: 0,
      failed: 0,
      errors: [],
    };

    // Acquire lock to prevent concurrent processing
    const lock = await this.lockManager.acquire('birthday:processor', LOCK_TTL_MS);
    if (!lock) {
      this.logger?.debug('Could not acquire lock, skipping processing');
      return result;
    }

    try {
      // Find all due messages (limited by batch size)
      const dueMessages = await this.messageRepo.findDue();
      const batch = dueMessages.slice(0, batchSize);
      this.logger?.info('Found due messages', { count: batch.length });

      for (const message of batch) {
        result.processed++;

        try {
          await this.processMessage(message);
          result.succeeded++;
        } catch (error) {
          result.failed++;
          const err = error instanceof Error ? error : new Error(String(error));
          result.errors.push(err);
          this.logger?.error('Failed to process message', {
            messageId: message.id,
            userId: message.userId,
            error: err.message,
          });

          // Increment attempts and record error
          await this.messageRepo.incrementAttempts(message.id, err.message);

          // Check if max attempts reached
          if (message.attempts + 1 >= MAX_ATTEMPTS) {
            await this.messageRepo.updateStatus(
              message.id,
              MessageStatus.FAILED,
              `Max attempts (${MAX_ATTEMPTS}) reached: ${err.message}`
            );
          }
        }
      }

      this.logger?.info('Processing complete', { ...result });
    } finally {
      await lock.release();
    }

    return result;
  }

  async retryFailedMessages(maxRetries: number): Promise<ProcessingResult> {
    const result: ProcessingResult = {
      processed: 0,
      succeeded: 0,
      failed: 0,
      errors: [],
    };

    // Acquire lock
    const lock = await this.lockManager.acquire('birthday:retry', LOCK_TTL_MS);
    if (!lock) {
      this.logger?.debug('Could not acquire lock for retry, skipping');
      return result;
    }

    try {
      // Find failed messages that haven't exceeded max retries
      const failedMessages = await this.messageRepo.findByStatus(MessageStatus.FAILED);
      const retriableMessages = failedMessages.filter((m: BirthdayMessage) => m.attempts < maxRetries);

      this.logger?.info('Found retriable messages', { count: retriableMessages.length });

      for (const message of retriableMessages) {
        result.processed++;

        try {
          // Reset status to pending and process
          await this.messageRepo.updateStatus(message.id, MessageStatus.PENDING);
          await this.processMessage(message);
          result.succeeded++;
        } catch (error) {
          result.failed++;
          const err = error instanceof Error ? error : new Error(String(error));
          result.errors.push(err);

          this.logger?.error('Retry failed for message', {
            messageId: message.id,
            error: err.message,
          });

          // Update status back to failed
          await this.messageRepo.updateStatus(message.id, MessageStatus.FAILED, err.message);
          await this.messageRepo.incrementAttempts(message.id, err.message);
        }
      }

      this.logger?.info('Retry processing complete', { ...result });
    } finally {
      await lock.release();
    }

    return result;
  }

  async recoverMissedMessages(): Promise<BirthdayMessage[]> {
    const unsent = await this.messageRepo.findUnsent();
    this.logger?.info('Found unsent messages for recovery', { count: unsent.length });
    return unsent;
  }

  private async processMessage(message: BirthdayMessage): Promise<void> {
    // Get user details
    const user = await this.userRepo.findById(message.userId);
    if (!user) {
      this.logger?.warn('User not found for message', {
        messageId: message.id,
        userId: message.userId,
      });
      return;
    }

    // Mark as processing
    await this.messageRepo.updateStatus(message.id, MessageStatus.PROCESSING);

    // Send email
    await this.emailService.sendBirthdayMessage(user.email, user.firstName, user.lastName);

    // Mark as sent
    await this.messageRepo.markAsSent(message.id);

    this.logger?.info('Birthday message sent', {
      messageId: message.id,
      userId: user.id,
      email: user.email,
    });
  }
}

export function newBirthdayUsecase(
  messageRepo: BirthdayMessageRepository,
  userRepo: UserRepository,
  emailService: EmailService,
  lockManager: LockManager,
  logger?: Logger
): BirthdayUsecase {
  return new BirthdayUsecaseImpl(messageRepo, userRepo, emailService, lockManager, logger);
}
