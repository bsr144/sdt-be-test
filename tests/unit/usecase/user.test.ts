import { newUserUsecase, CreateUserInput, UpdateUserInput } from '@/usecase/user';
import { ValidationError, NotFoundError, ConflictError } from '@/pkg/errors';

describe('User Usecase', () => {
  let mockUserRepo: any;
  let mockMessageRepo: any;
  let mockBirthdayUsecase: any;
  let usecase: ReturnType<typeof newUserUsecase>;

  beforeEach(() => {
    mockUserRepo = {
      create: jest.fn(),
      findById: jest.fn(),
      findByEmail: jest.fn(),
      findAll: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      emailExists: jest.fn(),
    };
    mockMessageRepo = {
      deleteByUserId: jest.fn(),
    };
    mockBirthdayUsecase = {
      scheduleMessage: jest.fn(),
      rescheduleMessage: jest.fn(),
      cancelMessage: jest.fn(),
    };
    usecase = newUserUsecase(mockUserRepo, mockMessageRepo, mockBirthdayUsecase);
  });

  describe('create', () => {
    const validInput: CreateUserInput = {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      birthday: '1990-01-15',
      location: 'America/New_York',
    };

    it('should create user with valid input', async () => {
      mockUserRepo.emailExists.mockResolvedValue(false);
      mockUserRepo.create.mockResolvedValue({
        id: '123',
        ...validInput,
        birthday: new Date(validInput.birthday),
      });
      mockBirthdayUsecase.scheduleMessage.mockResolvedValue(undefined);

      const result = await usecase.create(validInput);

      expect(result.id).toBe('123');
      expect(mockUserRepo.create).toHaveBeenCalled();
      expect(mockBirthdayUsecase.scheduleMessage).toHaveBeenCalled();
    });

    it('should validate email format', async () => {
      const input = { ...validInput, email: 'invalid-email' };

      await expect(usecase.create(input)).rejects.toThrow(ValidationError);
    });

    it('should validate email is not empty', async () => {
      const input = { ...validInput, email: '' };

      await expect(usecase.create(input)).rejects.toThrow(ValidationError);
    });

    it('should validate firstName is not empty', async () => {
      const input = { ...validInput, firstName: '' };

      await expect(usecase.create(input)).rejects.toThrow(ValidationError);
    });

    it('should validate lastName is not empty', async () => {
      const input = { ...validInput, lastName: '' };

      await expect(usecase.create(input)).rejects.toThrow(ValidationError);
    });

    it('should validate timezone', async () => {
      const input = { ...validInput, location: 'Invalid/Timezone' };

      await expect(usecase.create(input)).rejects.toThrow(ValidationError);
    });

    it('should validate birthday is in the past', async () => {
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);
      const input = { ...validInput, birthday: futureDate.toISOString().split('T')[0] };

      await expect(usecase.create(input)).rejects.toThrow(ValidationError);
    });

    it('should validate birthday format', async () => {
      const input = { ...validInput, birthday: 'not-a-date' };

      await expect(usecase.create(input)).rejects.toThrow(ValidationError);
    });

    it('should reject duplicate email', async () => {
      mockUserRepo.emailExists.mockResolvedValue(true);

      await expect(usecase.create(validInput)).rejects.toThrow(ConflictError);
    });

    it('should trim input fields', async () => {
      const input = {
        ...validInput,
        firstName: '  John  ',
        lastName: '  Doe  ',
        email: '  john@example.com  ',
      };
      mockUserRepo.emailExists.mockResolvedValue(false);
      mockUserRepo.create.mockResolvedValue({
        id: '123',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        birthday: new Date(validInput.birthday),
        location: validInput.location,
      });

      await usecase.create(input);

      expect(mockUserRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
        })
      );
    });
  });

  describe('findById', () => {
    it('should return user when found', async () => {
      const user = { id: '123', firstName: 'John', lastName: 'Doe' };
      mockUserRepo.findById.mockResolvedValue(user);

      const result = await usecase.findById('123');

      expect(result).toEqual(user);
    });

    it('should throw NotFoundError when user not found', async () => {
      mockUserRepo.findById.mockResolvedValue(null);

      await expect(usecase.findById('123')).rejects.toThrow(NotFoundError);
    });
  });

  describe('findAll', () => {
    it('should return all users', async () => {
      const users = [
        { id: '1', firstName: 'John' },
        { id: '2', firstName: 'Jane' },
      ];
      mockUserRepo.findAll.mockResolvedValue(users);

      const result = await usecase.findAll();

      expect(result).toEqual(users);
    });

    it('should return empty array when no users', async () => {
      mockUserRepo.findAll.mockResolvedValue([]);

      const result = await usecase.findAll();

      expect(result).toEqual([]);
    });
  });

  describe('update', () => {
    const existingUser = {
      id: '123',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      birthday: new Date('1990-01-15'),
      location: 'America/New_York',
    };

    it('should update user fields', async () => {
      mockUserRepo.findById.mockResolvedValue(existingUser);
      mockUserRepo.update.mockResolvedValue({ ...existingUser, firstName: 'Jane' });

      const result = await usecase.update('123', { firstName: 'Jane' });

      expect(result.firstName).toBe('Jane');
    });

    it('should throw NotFoundError when user not found', async () => {
      mockUserRepo.findById.mockResolvedValue(null);

      await expect(usecase.update('123', { firstName: 'Jane' })).rejects.toThrow(NotFoundError);
    });

    it('should validate email format on update', async () => {
      mockUserRepo.findById.mockResolvedValue(existingUser);

      await expect(usecase.update('123', { email: 'invalid-email' })).rejects.toThrow(ValidationError);
    });

    it('should check for duplicate email on update', async () => {
      mockUserRepo.findById.mockResolvedValue(existingUser);
      mockUserRepo.emailExists.mockResolvedValue(true);

      await expect(usecase.update('123', { email: 'taken@example.com' })).rejects.toThrow(ConflictError);
    });

    it('should allow same email on update', async () => {
      mockUserRepo.findById.mockResolvedValue(existingUser);
      mockUserRepo.emailExists.mockResolvedValue(false);
      mockUserRepo.update.mockResolvedValue(existingUser);

      await expect(usecase.update('123', { email: 'john@example.com' })).resolves.not.toThrow();
    });

    it('should reschedule message on birthday change', async () => {
      mockUserRepo.findById.mockResolvedValue(existingUser);
      mockUserRepo.update.mockResolvedValue({
        ...existingUser,
        birthday: new Date('1990-06-15'),
      });

      await usecase.update('123', { birthday: '1990-06-15' });

      expect(mockBirthdayUsecase.rescheduleMessage).toHaveBeenCalled();
    });

    it('should reschedule message on timezone change', async () => {
      mockUserRepo.findById.mockResolvedValue(existingUser);
      mockUserRepo.update.mockResolvedValue({
        ...existingUser,
        location: 'Europe/London',
      });

      await usecase.update('123', { location: 'Europe/London' });

      expect(mockBirthdayUsecase.rescheduleMessage).toHaveBeenCalled();
    });

    it('should validate timezone on update', async () => {
      mockUserRepo.findById.mockResolvedValue(existingUser);

      await expect(usecase.update('123', { location: 'Invalid/Timezone' })).rejects.toThrow(ValidationError);
    });
  });

  describe('delete', () => {
    it('should delete existing user', async () => {
      mockUserRepo.findById.mockResolvedValue({ id: '123' });
      mockMessageRepo.deleteByUserId.mockResolvedValue(undefined);
      mockUserRepo.delete.mockResolvedValue(undefined);

      await usecase.delete('123');

      expect(mockMessageRepo.deleteByUserId).toHaveBeenCalledWith('123');
      expect(mockUserRepo.delete).toHaveBeenCalledWith('123');
    });

    it('should throw NotFoundError for non-existent user', async () => {
      mockUserRepo.findById.mockResolvedValue(null);

      await expect(usecase.delete('123')).rejects.toThrow(NotFoundError);
    });

    it('should delete messages before deleting user', async () => {
      mockUserRepo.findById.mockResolvedValue({ id: '123' });
      mockMessageRepo.deleteByUserId.mockResolvedValue(undefined);
      mockUserRepo.delete.mockResolvedValue(undefined);

      await usecase.delete('123');

      // Verify order: messages deleted first
      const messageDeleteCall = mockMessageRepo.deleteByUserId.mock.invocationCallOrder[0];
      const userDeleteCall = mockUserRepo.delete.mock.invocationCallOrder[0];
      expect(messageDeleteCall).toBeLessThan(userDeleteCall);
    });
  });
});
