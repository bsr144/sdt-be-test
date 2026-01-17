import { newBirthdayUsecase } from '@/usecase/birthday';
import { MessageStatus } from '@/entity/birthday_message.entity';
import { User } from '@/entity/user.entity';

// Helper to create a mock user
function createMockUser(overrides: Partial<User> = {}): User {
  const user = new User();
  user.id = overrides.id || '123';
  user.firstName = overrides.firstName || 'John';
  user.lastName = overrides.lastName || 'Doe';
  user.email = overrides.email || 'john@example.com';
  user.birthday = overrides.birthday || new Date('1990-06-15');
  user.location = overrides.location || 'America/New_York';
  user.createdAt = overrides.createdAt || new Date();
  user.updatedAt = overrides.updatedAt || new Date();
  return user;
}

describe('Birthday Usecase', () => {
  let mockMessageRepo: any;
  let mockUserRepo: any;
  let mockEmailService: any;
  let mockLockManager: any;
  let mockLogger: any;
  let usecase: ReturnType<typeof newBirthdayUsecase>;

  beforeEach(() => {
    mockMessageRepo = {
      create: jest.fn(),
      findDue: jest.fn(),
      findUnsent: jest.fn(),
      findPendingByUserId: jest.fn(),
      findByUserIdAndYear: jest.fn(),
      updateStatus: jest.fn(),
      markAsSent: jest.fn(),
      incrementAttempts: jest.fn(),
      deleteByUserId: jest.fn(),
      delete: jest.fn(),
    };
    mockUserRepo = {
      findById: jest.fn(),
    };
    mockEmailService = {
      send: jest.fn(),
      sendBirthdayMessage: jest.fn(),
    };
    mockLockManager = {
      acquire: jest.fn(),
    };
    mockLogger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
    };
    usecase = newBirthdayUsecase(
      mockMessageRepo,
      mockUserRepo,
      mockEmailService,
      mockLockManager,
      mockLogger
    );
  });

  describe('scheduleMessage', () => {
    it('should create message for user', async () => {
      const user = createMockUser();
      mockMessageRepo.findByUserIdAndYear.mockResolvedValue(null);
      mockMessageRepo.create.mockResolvedValue({ id: 'msg-1', userId: '123' });

      await usecase.scheduleMessage(user);

      expect(mockMessageRepo.create).toHaveBeenCalled();
      const createCall = mockMessageRepo.create.mock.calls[0][0];
      expect(createCall.userId).toBe('123');
      expect(createCall.scheduledFor).toBeInstanceOf(Date);
    });

    it('should not create duplicate message for same year', async () => {
      const user = createMockUser();
      mockMessageRepo.findByUserIdAndYear.mockResolvedValue({
        id: 'existing-msg',
        userId: '123',
      });

      await usecase.scheduleMessage(user);

      expect(mockMessageRepo.create).not.toHaveBeenCalled();
    });

    it('should calculate correct scheduled time for user timezone', async () => {
      const user = createMockUser({ location: 'Asia/Tokyo' });
      mockMessageRepo.findByUserIdAndYear.mockResolvedValue(null);
      mockMessageRepo.create.mockResolvedValue({ id: 'msg-1' });

      await usecase.scheduleMessage(user);

      const createCall = mockMessageRepo.create.mock.calls[0][0];
      expect(createCall.scheduledFor).toBeInstanceOf(Date);
      // The scheduled time should be in the future
      expect(createCall.scheduledFor.getTime()).toBeGreaterThan(Date.now());
    });
  });

  describe('rescheduleMessage', () => {
    it('should delete existing messages and schedule new one', async () => {
      const user = createMockUser();
      mockMessageRepo.findByUserIdAndYear.mockResolvedValue(null);
      mockMessageRepo.create.mockResolvedValue({ id: 'msg-1' });

      await usecase.rescheduleMessage(user);

      expect(mockMessageRepo.deleteByUserId).toHaveBeenCalledWith('123');
      expect(mockMessageRepo.create).toHaveBeenCalled();
    });
  });

  describe('cancelMessage', () => {
    it('should delete all messages for user', async () => {
      await usecase.cancelMessage('123');

      expect(mockMessageRepo.deleteByUserId).toHaveBeenCalledWith('123');
    });
  });

  describe('processDueMessages', () => {
    it('should acquire lock before processing', async () => {
      const mockLock = { release: jest.fn() };
      mockLockManager.acquire.mockResolvedValue(mockLock);
      mockMessageRepo.findDue.mockResolvedValue([]);

      await usecase.processDueMessages();

      expect(mockLockManager.acquire).toHaveBeenCalledWith(
        'birthday:processor',
        expect.any(Number)
      );
    });

    it('should skip processing if lock not acquired', async () => {
      mockLockManager.acquire.mockResolvedValue(null);

      const result = await usecase.processDueMessages();

      expect(mockMessageRepo.findDue).not.toHaveBeenCalled();
      expect(result.processed).toBe(0);
    });

    it('should process due messages', async () => {
      const mockLock = { release: jest.fn() };
      mockLockManager.acquire.mockResolvedValue(mockLock);
      mockMessageRepo.findDue.mockResolvedValue([
        { id: 'msg-1', userId: 'user-1', status: MessageStatus.PENDING },
      ]);
      mockUserRepo.findById.mockResolvedValue({
        id: 'user-1',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
      });
      mockEmailService.sendBirthdayMessage.mockResolvedValue(undefined);

      await usecase.processDueMessages();

      expect(mockEmailService.sendBirthdayMessage).toHaveBeenCalledWith(
        'john@example.com',
        'John',
        'Doe'
      );
      expect(mockMessageRepo.markAsSent).toHaveBeenCalledWith('msg-1');
    });

    it('should release lock after processing', async () => {
      const mockLock = { release: jest.fn() };
      mockLockManager.acquire.mockResolvedValue(mockLock);
      mockMessageRepo.findDue.mockResolvedValue([]);

      await usecase.processDueMessages();

      expect(mockLock.release).toHaveBeenCalled();
    });

    it('should mark message as sent on success', async () => {
      const mockLock = { release: jest.fn() };
      mockLockManager.acquire.mockResolvedValue(mockLock);
      mockMessageRepo.findDue.mockResolvedValue([
        { id: 'msg-1', userId: 'user-1' },
      ]);
      mockUserRepo.findById.mockResolvedValue({
        id: 'user-1',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
      });
      mockEmailService.sendBirthdayMessage.mockResolvedValue(undefined);

      await usecase.processDueMessages();

      expect(mockMessageRepo.markAsSent).toHaveBeenCalledWith('msg-1');
    });

    it('should increment attempts on failure', async () => {
      const mockLock = { release: jest.fn() };
      mockLockManager.acquire.mockResolvedValue(mockLock);
      mockMessageRepo.findDue.mockResolvedValue([
        { id: 'msg-1', userId: 'user-1', attempts: 0 },
      ]);
      mockUserRepo.findById.mockResolvedValue({
        id: 'user-1',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
      });
      mockEmailService.sendBirthdayMessage.mockRejectedValue(new Error('Send failed'));

      await usecase.processDueMessages();

      expect(mockMessageRepo.incrementAttempts).toHaveBeenCalledWith('msg-1', 'Send failed');
    });

    it('should return processing stats', async () => {
      const mockLock = { release: jest.fn() };
      mockLockManager.acquire.mockResolvedValue(mockLock);
      mockMessageRepo.findDue.mockResolvedValue([
        { id: 'msg-1', userId: 'user-1' },
        { id: 'msg-2', userId: 'user-2' },
      ]);
      mockUserRepo.findById
        .mockResolvedValueOnce({
          id: 'user-1',
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
        })
        .mockResolvedValueOnce({
          id: 'user-2',
          firstName: 'Jane',
          lastName: 'Doe',
          email: 'jane@example.com',
        });
      mockEmailService.sendBirthdayMessage
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('Failed'));

      const result = await usecase.processDueMessages();

      expect(result.processed).toBe(2);
      expect(result.succeeded).toBe(1);
      expect(result.failed).toBe(1);
    });

    it('should skip if user not found', async () => {
      const mockLock = { release: jest.fn() };
      mockLockManager.acquire.mockResolvedValue(mockLock);
      mockMessageRepo.findDue.mockResolvedValue([
        { id: 'msg-1', userId: 'user-1' },
      ]);
      mockUserRepo.findById.mockResolvedValue(null);

      await usecase.processDueMessages();

      expect(mockEmailService.sendBirthdayMessage).not.toHaveBeenCalled();
    });
  });

  describe('recoverMissedMessages', () => {
    it('should find unsent past messages', async () => {
      mockMessageRepo.findUnsent.mockResolvedValue([
        { id: 'msg-1', userId: 'user-1', scheduledFor: new Date(Date.now() - 3600000) },
      ]);

      const missed = await usecase.recoverMissedMessages();

      expect(mockMessageRepo.findUnsent).toHaveBeenCalled();
      expect(missed).toHaveLength(1);
    });

    it('should return empty array if no missed messages', async () => {
      mockMessageRepo.findUnsent.mockResolvedValue([]);

      const missed = await usecase.recoverMissedMessages();

      expect(missed).toHaveLength(0);
    });
  });
});
