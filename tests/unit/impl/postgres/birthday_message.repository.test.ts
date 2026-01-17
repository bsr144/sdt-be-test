import { DataSource } from 'typeorm';
import { PostgresBirthdayMessageRepository } from '@/impl/postgres/birthday_message.repository';
import { PostgresUserRepository } from '@/impl/postgres/user.repository';
import { User } from '@/entity/user.entity';
import { BirthdayMessage, MessageStatus } from '@/entity/birthday_message.entity';

describe('PostgresBirthdayMessageRepository', () => {
  let dataSource: DataSource;
  let messageRepo: PostgresBirthdayMessageRepository;
  let userRepo: PostgresUserRepository;
  let testUser: User;

  beforeAll(async () => {
    // Use SQLite in-memory for fast tests
    dataSource = new DataSource({
      type: 'better-sqlite3',
      database: ':memory:',
      entities: [User, BirthdayMessage],
      synchronize: true,
      logging: false,
    });
    await dataSource.initialize();
    messageRepo = new PostgresBirthdayMessageRepository(dataSource);
    userRepo = new PostgresUserRepository(dataSource);
  });

  afterAll(async () => {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  });

  beforeEach(async () => {
    // Clear tables before each test (messages first due to FK)
    await dataSource.getRepository(BirthdayMessage).clear();
    await dataSource.getRepository(User).clear();

    // Create test user
    testUser = await userRepo.create({
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      birthday: new Date('1990-01-15'),
      location: 'America/New_York',
    });
  });

  describe('create', () => {
    it('should create message with valid input', async () => {
      const scheduledFor = new Date('2024-01-15T14:00:00Z');
      const message = await messageRepo.create({
        userId: testUser.id,
        scheduledFor,
      });

      expect(message.id).toBeDefined();
      expect(message.userId).toBe(testUser.id);
      expect(message.status).toBe(MessageStatus.PENDING);
      expect(message.attempts).toBe(0);
    });

    it('should generate UUID for id', async () => {
      const message = await messageRepo.create({
        userId: testUser.id,
        scheduledFor: new Date(),
      });

      expect(message.id).toMatch(/^[0-9a-f-]{36}$/i);
    });

    it('should allow setting initial status', async () => {
      const message = await messageRepo.create({
        userId: testUser.id,
        scheduledFor: new Date(),
        status: MessageStatus.PROCESSING,
      });

      expect(message.status).toBe(MessageStatus.PROCESSING);
    });
  });

  describe('findById', () => {
    it('should find message by id', async () => {
      const created = await messageRepo.create({
        userId: testUser.id,
        scheduledFor: new Date(),
      });

      const found = await messageRepo.findById(created.id);

      expect(found).not.toBeNull();
      expect(found!.id).toBe(created.id);
    });

    it('should return null for non-existent id', async () => {
      const found = await messageRepo.findById('00000000-0000-0000-0000-000000000000');

      expect(found).toBeNull();
    });
  });

  describe('findPendingByUserId', () => {
    it('should find pending messages for user', async () => {
      await messageRepo.create({
        userId: testUser.id,
        scheduledFor: new Date(),
        status: MessageStatus.PENDING,
      });
      await messageRepo.create({
        userId: testUser.id,
        scheduledFor: new Date(),
        status: MessageStatus.SENT, // Not pending
      });

      const messages = await messageRepo.findPendingByUserId(testUser.id);

      expect(messages).toHaveLength(1);
      expect(messages[0].status).toBe(MessageStatus.PENDING);
    });

    it('should return empty array if no pending messages', async () => {
      await messageRepo.create({
        userId: testUser.id,
        scheduledFor: new Date(),
        status: MessageStatus.SENT,
      });

      const messages = await messageRepo.findPendingByUserId(testUser.id);

      expect(messages).toHaveLength(0);
    });

    it('should not return messages for other users', async () => {
      const otherUser = await userRepo.create({
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane@example.com',
        birthday: new Date('1992-05-20'),
        location: 'Europe/London',
      });

      await messageRepo.create({
        userId: otherUser.id,
        scheduledFor: new Date(),
        status: MessageStatus.PENDING,
      });

      const messages = await messageRepo.findPendingByUserId(testUser.id);

      expect(messages).toHaveLength(0);
    });
  });

  describe('findDue', () => {
    it('should find messages that are due', async () => {
      const pastTime = new Date(Date.now() - 60000); // 1 minute ago
      const futureTime = new Date(Date.now() + 60000); // 1 minute from now

      await messageRepo.create({
        userId: testUser.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });
      await messageRepo.create({
        userId: testUser.id,
        scheduledFor: futureTime, // Not due yet
        status: MessageStatus.PENDING,
      });

      const dueMessages = await messageRepo.findDue();

      expect(dueMessages.length).toBe(1);
    });

    it('should not return non-pending messages', async () => {
      const pastTime = new Date(Date.now() - 60000);

      await messageRepo.create({
        userId: testUser.id,
        scheduledFor: pastTime,
        status: MessageStatus.SENT, // Already sent
      });

      const dueMessages = await messageRepo.findDue();

      expect(dueMessages).toHaveLength(0);
    });
  });

  describe('findUnsent', () => {
    it('should find unsent messages past their scheduled time', async () => {
      const pastTime = new Date(Date.now() - 3600000); // 1 hour ago

      await messageRepo.create({
        userId: testUser.id,
        scheduledFor: pastTime,
        status: MessageStatus.PENDING,
      });

      const unsent = await messageRepo.findUnsent();

      expect(unsent.length).toBeGreaterThan(0);
    });
  });

  describe('updateStatus', () => {
    it('should update message status', async () => {
      const message = await messageRepo.create({
        userId: testUser.id,
        scheduledFor: new Date(),
      });

      await messageRepo.updateStatus(message.id, MessageStatus.PROCESSING);

      const updated = await messageRepo.findById(message.id);
      expect(updated!.status).toBe(MessageStatus.PROCESSING);
    });

    it('should update status with error', async () => {
      const message = await messageRepo.create({
        userId: testUser.id,
        scheduledFor: new Date(),
      });

      await messageRepo.updateStatus(message.id, MessageStatus.FAILED, 'Connection timeout');

      const updated = await messageRepo.findById(message.id);
      expect(updated!.status).toBe(MessageStatus.FAILED);
      expect(updated!.error).toBe('Connection timeout');
    });
  });

  describe('markAsSent', () => {
    it('should mark message as sent', async () => {
      const message = await messageRepo.create({
        userId: testUser.id,
        scheduledFor: new Date(),
      });

      await messageRepo.markAsSent(message.id);

      const updated = await messageRepo.findById(message.id);
      expect(updated!.status).toBe(MessageStatus.SENT);
      expect(updated!.sentAt).not.toBeNull();
    });
  });

  describe('incrementAttempts', () => {
    it('should increment attempts counter', async () => {
      const message = await messageRepo.create({
        userId: testUser.id,
        scheduledFor: new Date(),
      });

      await messageRepo.incrementAttempts(message.id);

      const updated = await messageRepo.findById(message.id);
      expect(updated!.attempts).toBe(1);
      expect(updated!.lastAttemptAt).not.toBeNull();
    });

    it('should record error on failure', async () => {
      const message = await messageRepo.create({
        userId: testUser.id,
        scheduledFor: new Date(),
      });

      await messageRepo.incrementAttempts(message.id, 'Network error');

      const updated = await messageRepo.findById(message.id);
      expect(updated!.attempts).toBe(1);
      expect(updated!.error).toBe('Network error');
    });
  });

  describe('deleteByUserId', () => {
    it('should delete all messages for user', async () => {
      await messageRepo.create({
        userId: testUser.id,
        scheduledFor: new Date(),
      });
      await messageRepo.create({
        userId: testUser.id,
        scheduledFor: new Date(),
      });

      await messageRepo.deleteByUserId(testUser.id);

      const messages = await messageRepo.findPendingByUserId(testUser.id);
      expect(messages).toHaveLength(0);
    });

    it('should not delete messages for other users', async () => {
      const otherUser = await userRepo.create({
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane@example.com',
        birthday: new Date('1992-05-20'),
        location: 'Europe/London',
      });

      await messageRepo.create({
        userId: testUser.id,
        scheduledFor: new Date(),
      });
      await messageRepo.create({
        userId: otherUser.id,
        scheduledFor: new Date(),
      });

      await messageRepo.deleteByUserId(testUser.id);

      const otherMessages = await messageRepo.findPendingByUserId(otherUser.id);
      expect(otherMessages).toHaveLength(1);
    });
  });

  describe('delete', () => {
    it('should delete message by id', async () => {
      const message = await messageRepo.create({
        userId: testUser.id,
        scheduledFor: new Date(),
      });

      await messageRepo.delete(message.id);

      const found = await messageRepo.findById(message.id);
      expect(found).toBeNull();
    });
  });

  describe('findByUserIdAndYear', () => {
    it('should find message for user in specific year', async () => {
      const scheduledFor = new Date('2024-01-15T14:00:00Z');
      await messageRepo.create({
        userId: testUser.id,
        scheduledFor,
      });

      const message = await messageRepo.findByUserIdAndYear(testUser.id, 2024);

      expect(message).not.toBeNull();
      expect(message!.userId).toBe(testUser.id);
    });

    it('should return null if no message for that year', async () => {
      const scheduledFor = new Date('2024-01-15T14:00:00Z');
      await messageRepo.create({
        userId: testUser.id,
        scheduledFor,
      });

      const message = await messageRepo.findByUserIdAndYear(testUser.id, 2025);

      expect(message).toBeNull();
    });

    it('should return null for different user', async () => {
      const otherUser = await userRepo.create({
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane@example.com',
        birthday: new Date('1992-05-20'),
        location: 'Europe/London',
      });

      await messageRepo.create({
        userId: otherUser.id,
        scheduledFor: new Date('2024-01-15T14:00:00Z'),
      });

      const message = await messageRepo.findByUserIdAndYear(testUser.id, 2024);

      expect(message).toBeNull();
    });
  });
});
