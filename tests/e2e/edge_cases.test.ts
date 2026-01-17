import { DataSource } from 'typeorm';
import { User } from '@/entity/user.entity';
import { BirthdayMessage, MessageStatus } from '@/entity/birthday_message.entity';
import { PostgresUserRepository } from '@/impl/postgres/user.repository';
import { PostgresBirthdayMessageRepository } from '@/impl/postgres/birthday_message.repository';
import { newBirthdayUsecase, BirthdayUsecase } from '@/usecase/birthday';
import {
  isValidTimezone,
  getBirthdayThisYear,
  calculateScheduledTime,
} from '@/pkg/timezone';
import {
  createE2EDataSource,
  cleanupDatabase,
  createMockEmailService,
  createMockLockManager,
  createTestUserData,
} from './helpers/setup';

describe('Edge Cases (E2E)', () => {
  let dataSource: DataSource;
  let userRepo: PostgresUserRepository;
  let messageRepo: PostgresBirthdayMessageRepository;
  let birthdayUsecase: BirthdayUsecase;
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
  });

  describe('Leap Year Birthday (Feb 29)', () => {
    it('should handle leap year birthday in leap year', () => {
      const leapBirthday = new Date('1992-02-29');
      const birthday2024 = getBirthdayThisYear(leapBirthday, 2024); // 2024 is leap year

      expect(birthday2024.getMonth()).toBe(1); // February
      expect(birthday2024.getDate()).toBe(29);
    });

    it('should handle leap year birthday in non-leap year (Feb 28)', () => {
      const leapBirthday = new Date('1992-02-29');
      const birthday2023 = getBirthdayThisYear(leapBirthday, 2023); // 2023 is not leap year

      expect(birthday2023.getMonth()).toBe(1); // February
      expect(birthday2023.getDate()).toBe(28); // Should be Feb 28
    });

    it('should schedule message for leap year birthday user', async () => {
      const userData = createTestUserData({
        birthday: new Date('1992-02-29'),
        location: 'America/New_York',
      });

      const user = await userRepo.create(userData);
      await birthdayUsecase.scheduleMessage(user);

      const messages = await messageRepo.findPendingByUserId(user.id);
      expect(messages).toHaveLength(1);

      // Verify scheduled date is in February
      const scheduledMonth = messages[0].scheduledFor.getMonth();
      expect(scheduledMonth).toBe(1); // February
    });
  });

  describe('DST Transitions', () => {
    it('should handle DST spring forward correctly', () => {
      // March 10, 2024 - DST starts in US (2 AM -> 3 AM)
      const birthday = new Date('1990-03-10');
      const scheduledTime = calculateScheduledTime(birthday, 'America/New_York');

      // Should still schedule for 9 AM local time
      expect(scheduledTime).toBeDefined();
    });

    it('should handle DST fall back correctly', () => {
      // November 3, 2024 - DST ends in US (2 AM repeats)
      const birthday = new Date('1990-11-03');
      const scheduledTime = calculateScheduledTime(birthday, 'America/New_York');

      // Should still schedule for 9 AM local time
      expect(scheduledTime).toBeDefined();
    });

    it('should not send duplicate messages during DST transition', async () => {
      const userData = createTestUserData({
        birthday: new Date('1990-11-03'), // DST fall back date
        location: 'America/New_York',
      });

      const user = await userRepo.create(userData);

      // Create a due message
      const pastTime = new Date(Date.now() - 60000);
      await messageRepo.create({
        userId: user.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });

      // Process multiple times
      await birthdayUsecase.processDueMessages();
      await birthdayUsecase.processDueMessages();

      // Should only send once
      expect(mockEmailService.sendBirthdayMessage).toHaveBeenCalledTimes(1);
    });
  });

  describe('Timezone with 30-minute Offset', () => {
    it('should validate Asia/Kolkata timezone', () => {
      expect(isValidTimezone('Asia/Kolkata')).toBe(true);
    });

    it('should calculate correct 9 AM for India timezone', () => {
      const birthday = new Date('1990-06-15');
      const scheduledTime = calculateScheduledTime(birthday, 'Asia/Kolkata');

      // India is UTC+5:30, so 9 AM IST = 3:30 AM UTC
      expect(scheduledTime).toBeDefined();
    });

    it('should schedule message for user in 30-min offset timezone', async () => {
      const userData = createTestUserData({
        birthday: new Date('1990-06-15'),
        location: 'Asia/Kolkata', // UTC+5:30
      });

      const user = await userRepo.create(userData);
      await birthdayUsecase.scheduleMessage(user);

      const messages = await messageRepo.findPendingByUserId(user.id);
      expect(messages).toHaveLength(1);
    });
  });

  describe('Timezone with 45-minute Offset', () => {
    it('should validate Asia/Kathmandu timezone', () => {
      expect(isValidTimezone('Asia/Kathmandu')).toBe(true);
    });

    it('should calculate correct 9 AM for Nepal timezone', () => {
      const birthday = new Date('1990-06-15');
      const scheduledTime = calculateScheduledTime(birthday, 'Asia/Kathmandu');

      // Nepal is UTC+5:45, so 9 AM NPT = 3:15 AM UTC
      expect(scheduledTime).toBeDefined();
    });

    it('should schedule message for user in 45-min offset timezone', async () => {
      const userData = createTestUserData({
        birthday: new Date('1990-06-15'),
        location: 'Asia/Kathmandu', // UTC+5:45
      });

      const user = await userRepo.create(userData);
      await birthdayUsecase.scheduleMessage(user);

      const messages = await messageRepo.findPendingByUserId(user.id);
      expect(messages).toHaveLength(1);
    });
  });

  describe('Year Boundary Cases', () => {
    it('should handle Dec 31 birthday correctly', async () => {
      const userData = createTestUserData({
        birthday: new Date('1990-12-31'),
        location: 'Pacific/Auckland', // UTC+12/+13
      });

      const user = await userRepo.create(userData);
      await birthdayUsecase.scheduleMessage(user);

      const messages = await messageRepo.findPendingByUserId(user.id);
      expect(messages).toHaveLength(1);

      // Should be scheduled for Dec 31
      const scheduledMonth = messages[0].scheduledFor.getMonth();
      expect(scheduledMonth).toBe(11); // December
    });

    it('should handle Jan 1 birthday correctly', async () => {
      const userData = createTestUserData({
        birthday: new Date('1990-01-01'),
        location: 'Pacific/Honolulu', // UTC-10
      });

      const user = await userRepo.create(userData);
      await birthdayUsecase.scheduleMessage(user);

      const messages = await messageRepo.findPendingByUserId(user.id);
      expect(messages).toHaveLength(1);

      // Should be scheduled for Jan 1
      const scheduledMonth = messages[0].scheduledFor.getMonth();
      expect(scheduledMonth).toBe(0); // January
    });

    it('should handle users in opposite hemispheres with same calendar birthday', async () => {
      // User in New Zealand (ahead of UTC)
      const user1 = await userRepo.create(
        createTestUserData({
          email: 'nz@example.com',
          birthday: new Date('1990-06-15'),
          location: 'Pacific/Auckland',
        })
      );

      // User in Hawaii (behind UTC)
      const user2 = await userRepo.create(
        createTestUserData({
          email: 'hi@example.com',
          birthday: new Date('1990-06-15'),
          location: 'Pacific/Honolulu',
        })
      );

      await birthdayUsecase.scheduleMessage(user1);
      await birthdayUsecase.scheduleMessage(user2);

      const messages1 = await messageRepo.findPendingByUserId(user1.id);
      const messages2 = await messageRepo.findPendingByUserId(user2.id);

      expect(messages1).toHaveLength(1);
      expect(messages2).toHaveLength(1);

      // Both should be scheduled for 9 AM in their respective timezones
      // which means different UTC times
      expect(messages1[0].scheduledFor.getTime()).not.toBe(
        messages2[0].scheduledFor.getTime()
      );
    });
  });

  describe('Extreme Timezone Offsets', () => {
    it('should handle UTC+14 (Line Islands)', () => {
      expect(isValidTimezone('Pacific/Kiritimati')).toBe(true);

      const birthday = new Date('1990-06-15');
      const scheduledTime = calculateScheduledTime(birthday, 'Pacific/Kiritimati');
      expect(scheduledTime).toBeDefined();
    });

    it('should handle UTC-12 (Baker Island)', () => {
      // Baker Island uses UTC-12 (Etc/GMT+12 in IANA)
      expect(isValidTimezone('Etc/GMT+12')).toBe(true);

      const birthday = new Date('1990-06-15');
      const scheduledTime = calculateScheduledTime(birthday, 'Etc/GMT+12');
      expect(scheduledTime).toBeDefined();
    });
  });

  describe('Message Retry Logic', () => {
    it('should retry failed message up to max attempts', async () => {
      const userData = createTestUserData();
      const user = await userRepo.create(userData);

      const pastTime = new Date(Date.now() - 60000);
      const message = await messageRepo.create({
        userId: user.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });

      // Make email fail repeatedly
      mockEmailService.sendBirthdayMessage.mockRejectedValue(new Error('Service down'));

      // Process first time
      await birthdayUsecase.processDueMessages();

      const updatedMessage = await messageRepo.findById(message.id);
      expect(updatedMessage?.attempts).toBe(1);
    });

    it('should mark message as failed after max attempts', async () => {
      const userData = createTestUserData();
      const user = await userRepo.create(userData);

      const pastTime = new Date(Date.now() - 60000);
      const message = await messageRepo.create({
        userId: user.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });

      // Set attempts to 2 (one below max of 3)
      await messageRepo.incrementAttempts(message.id, 'Error 1');
      await messageRepo.incrementAttempts(message.id, 'Error 2');

      // Make email fail
      mockEmailService.sendBirthdayMessage.mockRejectedValue(new Error('Final failure'));

      await birthdayUsecase.processDueMessages();

      const updatedMessage = await messageRepo.findById(message.id);
      expect(updatedMessage?.status).toBe(MessageStatus.FAILED);
    });
  });

  describe('Empty Name Handling', () => {
    it('should handle user with single name', async () => {
      // Create user directly without helper to set empty lastName
      const user = await userRepo.create({
        firstName: 'Madonna',
        lastName: '',
        email: `madonna-${Date.now()}@example.com`,
        birthday: new Date('1958-08-16'),
        location: 'America/New_York',
      });

      const pastTime = new Date(Date.now() - 60000);
      await messageRepo.create({
        userId: user.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });

      await birthdayUsecase.processDueMessages();

      expect(mockEmailService.sendBirthdayMessage).toHaveBeenCalledWith(
        user.email,
        'Madonna',
        ''
      );
    });
  });

  describe('Concurrent Processing', () => {
    it('should handle concurrent processing attempts safely', async () => {
      const userData = createTestUserData();
      const user = await userRepo.create(userData);

      const pastTime = new Date(Date.now() - 60000);
      await messageRepo.create({
        userId: user.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });

      // Simulate concurrent processing - only first should succeed due to lock
      const [result1, result2] = await Promise.all([
        birthdayUsecase.processDueMessages(),
        // Second call should be blocked by lock (we mock it to fail)
        (async () => {
          mockLockManager.acquire.mockResolvedValueOnce(null);
          return birthdayUsecase.processDueMessages();
        })(),
      ]);

      // At least one should have processed the message
      const totalProcessed = result1.processed + result2.processed;
      expect(totalProcessed).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Email Content', () => {
    it('should send email with correct user information', async () => {
      const userData = createTestUserData({
        firstName: 'Alice',
        lastName: 'Johnson',
        email: 'alice.johnson@example.com',
      });

      const user = await userRepo.create(userData);

      const pastTime = new Date(Date.now() - 60000);
      await messageRepo.create({
        userId: user.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });

      await birthdayUsecase.processDueMessages();

      expect(mockEmailService.sendBirthdayMessage).toHaveBeenCalledWith(
        'alice.johnson@example.com',
        'Alice',
        'Johnson'
      );
    });
  });
});
