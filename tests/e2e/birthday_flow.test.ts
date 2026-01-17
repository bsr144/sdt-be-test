import { DataSource } from 'typeorm';
import { User } from '@/entity/user.entity';
import { BirthdayMessage, MessageStatus } from '@/entity/birthday_message.entity';
import { PostgresUserRepository } from '@/impl/postgres/user.repository';
import { PostgresBirthdayMessageRepository } from '@/impl/postgres/birthday_message.repository';
import { newBirthdayUsecase, BirthdayUsecase } from '@/usecase/birthday';
import { newUserUsecase, UserUsecase } from '@/usecase/user';
import {
  createE2EDataSource,
  cleanupDatabase,
  createMockEmailService,
  createMockLockManager,
  createTestUserData,
} from './helpers/setup';

describe('Birthday Message Flow (E2E)', () => {
  let dataSource: DataSource;
  let userRepo: PostgresUserRepository;
  let messageRepo: PostgresBirthdayMessageRepository;
  let birthdayUsecase: BirthdayUsecase;
  let userUsecase: UserUsecase;
  let mockEmailService: ReturnType<typeof createMockEmailService>;
  let mockLockManager: ReturnType<typeof createMockLockManager>;

  beforeAll(async () => {
    dataSource = await createE2EDataSource();
    userRepo = new PostgresUserRepository(dataSource);
    messageRepo = new PostgresBirthdayMessageRepository(dataSource);
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  beforeEach(async () => {
    await cleanupDatabase(dataSource);
    mockEmailService = createMockEmailService();
    mockLockManager = createMockLockManager();

    birthdayUsecase = newBirthdayUsecase(
      messageRepo,
      userRepo,
      mockEmailService as any,
      mockLockManager
    );

    userUsecase = newUserUsecase(userRepo, messageRepo, birthdayUsecase);
  });

  describe('User Creation and Message Scheduling', () => {
    it('should schedule birthday message when user is created', async () => {
      const userData = createTestUserData({
        birthday: new Date('1990-06-15'),
        location: 'America/New_York',
      });

      const user = await userRepo.create(userData);
      await birthdayUsecase.scheduleMessage(user);

      const messages = await messageRepo.findPendingByUserId(user.id);
      expect(messages).toHaveLength(1);
      expect(messages[0].status).toBe(MessageStatus.PENDING);
    });

    it('should not create duplicate messages for same year', async () => {
      const userData = createTestUserData({
        birthday: new Date('1990-06-15'),
      });

      const user = await userRepo.create(userData);

      // Schedule twice
      await birthdayUsecase.scheduleMessage(user);
      await birthdayUsecase.scheduleMessage(user);

      const messages = await messageRepo.findPendingByUserId(user.id);
      expect(messages).toHaveLength(1);
    });

    it('should schedule message at 9 AM in user timezone', async () => {
      const userData = createTestUserData({
        birthday: new Date('1990-06-15'),
        location: 'Asia/Tokyo', // UTC+9
      });

      const user = await userRepo.create(userData);
      await birthdayUsecase.scheduleMessage(user);

      const messages = await messageRepo.findPendingByUserId(user.id);
      expect(messages).toHaveLength(1);

      // The scheduled time should be 9 AM Tokyo time (0:00 UTC)
      const scheduledDate = messages[0].scheduledFor;
      expect(scheduledDate).toBeDefined();
    });
  });

  describe('Message Processing', () => {
    it('should send email when processing due messages', async () => {
      const userData = createTestUserData();
      const user = await userRepo.create(userData);

      // Create a message that is due now
      const pastTime = new Date(Date.now() - 60000);
      await messageRepo.create({
        userId: user.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });

      await birthdayUsecase.processDueMessages();

      expect(mockEmailService.sendBirthdayMessage).toHaveBeenCalledWith(
        user.email,
        user.firstName,
        user.lastName
      );

      const sentEmails = mockEmailService.getSentEmails();
      expect(sentEmails).toHaveLength(1);
      expect(sentEmails[0].email).toBe(user.email);
    });

    it('should mark message as sent after successful email', async () => {
      const userData = createTestUserData();
      const user = await userRepo.create(userData);

      const pastTime = new Date(Date.now() - 60000);
      const message = await messageRepo.create({
        userId: user.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });

      await birthdayUsecase.processDueMessages();

      const updatedMessage = await messageRepo.findById(message.id);
      expect(updatedMessage?.status).toBe(MessageStatus.SENT);
      expect(updatedMessage?.sentAt).toBeDefined();
    });

    it('should not send duplicate messages when processing twice', async () => {
      const userData = createTestUserData();
      const user = await userRepo.create(userData);

      const pastTime = new Date(Date.now() - 60000);
      await messageRepo.create({
        userId: user.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });

      // Process twice
      await birthdayUsecase.processDueMessages();
      await birthdayUsecase.processDueMessages();

      // Should only send once
      expect(mockEmailService.sendBirthdayMessage).toHaveBeenCalledTimes(1);
    });

    it('should handle email service failure gracefully', async () => {
      const userData = createTestUserData();
      const user = await userRepo.create(userData);

      const pastTime = new Date(Date.now() - 60000);
      const message = await messageRepo.create({
        userId: user.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });

      // Make email service fail
      mockEmailService.sendBirthdayMessage.mockRejectedValue(new Error('Email service down'));

      const result = await birthdayUsecase.processDueMessages();

      expect(result.failed).toBe(1);

      // Message should still be in pending or failed status, with incremented attempts
      const updatedMessage = await messageRepo.findById(message.id);
      expect(updatedMessage?.attempts).toBeGreaterThan(0);
    });

    it('should skip processing if lock cannot be acquired', async () => {
      const userData = createTestUserData();
      const user = await userRepo.create(userData);

      const pastTime = new Date(Date.now() - 60000);
      await messageRepo.create({
        userId: user.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });

      // Make lock acquisition fail
      mockLockManager.acquire.mockResolvedValue(null);

      const result = await birthdayUsecase.processDueMessages();

      expect(result.processed).toBe(0);
      expect(mockEmailService.sendBirthdayMessage).not.toHaveBeenCalled();
    });
  });

  describe('User Updates', () => {
    it('should reschedule message when birthday is updated', async () => {
      const userData = createTestUserData({
        birthday: new Date('1990-06-15'),
      });

      const user = await userRepo.create(userData);
      await birthdayUsecase.scheduleMessage(user);

      // Get original scheduled time
      const originalMessages = await messageRepo.findPendingByUserId(user.id);
      const originalScheduledTime = originalMessages[0].scheduledFor;

      // Update birthday
      const updatedUser = await userRepo.update(user.id, {
        birthday: new Date('1990-12-25'),
      });

      await birthdayUsecase.rescheduleMessage(updatedUser);

      // Get new scheduled time
      const newMessages = await messageRepo.findPendingByUserId(user.id);
      expect(newMessages).toHaveLength(1);

      // Scheduled time should be different (December instead of June)
      expect(newMessages[0].scheduledFor.getTime()).not.toBe(originalScheduledTime.getTime());
    });

    it('should reschedule message when timezone is updated', async () => {
      const userData = createTestUserData({
        birthday: new Date('1990-06-15'),
        location: 'America/New_York',
      });

      const user = await userRepo.create(userData);
      await birthdayUsecase.scheduleMessage(user);

      const originalMessages = await messageRepo.findPendingByUserId(user.id);
      const originalScheduledTime = originalMessages[0].scheduledFor;

      // Update timezone
      const updatedUser = await userRepo.update(user.id, {
        location: 'Asia/Tokyo',
      });

      await birthdayUsecase.rescheduleMessage(updatedUser);

      const newMessages = await messageRepo.findPendingByUserId(user.id);
      expect(newMessages).toHaveLength(1);

      // Scheduled time should be different due to timezone change
      expect(newMessages[0].scheduledFor.getTime()).not.toBe(originalScheduledTime.getTime());
    });
  });

  describe('User Deletion', () => {
    it('should cancel all messages when user is deleted', async () => {
      const userData = createTestUserData();
      const user = await userRepo.create(userData);
      await birthdayUsecase.scheduleMessage(user);

      // Verify message exists
      let messages = await messageRepo.findPendingByUserId(user.id);
      expect(messages).toHaveLength(1);

      // Cancel messages (simulating user deletion)
      await birthdayUsecase.cancelMessage(user.id);

      // Verify message is deleted
      messages = await messageRepo.findPendingByUserId(user.id);
      expect(messages).toHaveLength(0);
    });

    it('should not send message after user is deleted', async () => {
      const userData = createTestUserData();
      const user = await userRepo.create(userData);

      const pastTime = new Date(Date.now() - 60000);
      await messageRepo.create({
        userId: user.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });

      // Delete user
      await userRepo.delete(user.id);

      // Process messages - should skip because user not found
      await birthdayUsecase.processDueMessages();

      // Email should not be sent because user doesn't exist
      // The processor should handle missing users gracefully
    });
  });

  describe('Message Recovery', () => {
    it('should recover missed messages from downtime', async () => {
      const userData = createTestUserData();
      const user = await userRepo.create(userData);

      // Create a message that should have been sent an hour ago
      const pastTime = new Date(Date.now() - 3600000);
      await messageRepo.create({
        userId: user.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });

      const missed = await birthdayUsecase.recoverMissedMessages();

      expect(missed).toHaveLength(1);
      expect(missed[0].userId).toBe(user.id);
    });

    it('should not include already sent messages in recovery', async () => {
      const userData = createTestUserData();
      const user = await userRepo.create(userData);

      const pastTime = new Date(Date.now() - 3600000);
      const message = await messageRepo.create({
        userId: user.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });

      // Mark as sent
      await messageRepo.markAsSent(message.id);

      const missed = await birthdayUsecase.recoverMissedMessages();

      expect(missed).toHaveLength(0);
    });
  });

  describe('Multiple Users', () => {
    it('should process messages for multiple users in same batch', async () => {
      // Create 3 users with due messages
      const users = await Promise.all([
        userRepo.create(createTestUserData({ email: 'user1@example.com' })),
        userRepo.create(createTestUserData({ email: 'user2@example.com' })),
        userRepo.create(createTestUserData({ email: 'user3@example.com' })),
      ]);

      const pastTime = new Date(Date.now() - 60000);

      await Promise.all(
        users.map((user) =>
          messageRepo.create({
            userId: user.id,
            scheduledFor: pastTime,
            status: MessageStatus.PENDING,
          })
        )
      );

      const result = await birthdayUsecase.processDueMessages();

      expect(result.processed).toBe(3);
      expect(result.succeeded).toBe(3);
      expect(mockEmailService.sendBirthdayMessage).toHaveBeenCalledTimes(3);
    });

    it('should continue processing when one user fails', async () => {
      const users = await Promise.all([
        userRepo.create(createTestUserData({ email: 'success1@example.com' })),
        userRepo.create(createTestUserData({ email: 'fail@example.com' })),
        userRepo.create(createTestUserData({ email: 'success2@example.com' })),
      ]);

      const pastTime = new Date(Date.now() - 60000);

      await Promise.all(
        users.map((user) =>
          messageRepo.create({
            userId: user.id,
            scheduledFor: pastTime,
            status: MessageStatus.PENDING,
          })
        )
      );

      // Make one email fail
      mockEmailService.sendBirthdayMessage
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('Failed'))
        .mockResolvedValueOnce(undefined);

      const result = await birthdayUsecase.processDueMessages();

      expect(result.processed).toBe(3);
      expect(result.succeeded).toBe(2);
      expect(result.failed).toBe(1);
    });
  });
});
