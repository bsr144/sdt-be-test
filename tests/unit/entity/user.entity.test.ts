import { User } from '@/entity/user.entity';

describe('User Entity', () => {
  describe('constructor', () => {
    it('should create user with valid fields', () => {
      const user = new User();
      user.firstName = 'John';
      user.lastName = 'Doe';
      user.email = 'john@example.com';
      user.birthday = new Date('1990-01-15');
      user.location = 'America/New_York';

      expect(user.firstName).toBe('John');
      expect(user.lastName).toBe('Doe');
      expect(user.email).toBe('john@example.com');
      expect(user.birthday).toEqual(new Date('1990-01-15'));
      expect(user.location).toBe('America/New_York');
    });

    it('should allow setting id', () => {
      const user = new User();
      user.id = '123e4567-e89b-12d3-a456-426614174000';

      expect(user.id).toBe('123e4567-e89b-12d3-a456-426614174000');
    });
  });

  describe('fullName', () => {
    it('should return full name', () => {
      const user = new User();
      user.firstName = 'John';
      user.lastName = 'Doe';

      expect(user.fullName).toBe('John Doe');
    });

    it('should handle single name', () => {
      const user = new User();
      user.firstName = 'John';
      user.lastName = '';

      expect(user.fullName).toBe('John');
    });

    it('should trim whitespace', () => {
      const user = new User();
      user.firstName = '  John  ';
      user.lastName = '  Doe  ';

      expect(user.fullName).toBe('John Doe');
    });
  });

  describe('timestamps', () => {
    it('should have createdAt and updatedAt fields', () => {
      const user = new User();
      const now = new Date();
      user.createdAt = now;
      user.updatedAt = now;

      expect(user.createdAt).toBe(now);
      expect(user.updatedAt).toBe(now);
    });
  });

  describe('toJSON', () => {
    it('should serialize user to JSON', () => {
      const user = new User();
      user.id = '123e4567-e89b-12d3-a456-426614174000';
      user.firstName = 'John';
      user.lastName = 'Doe';
      user.email = 'john@example.com';
      user.birthday = new Date('1990-01-15');
      user.location = 'America/New_York';
      user.createdAt = new Date('2024-01-01');
      user.updatedAt = new Date('2024-01-01');

      const json = user.toJSON();

      expect(json).toEqual({
        id: '123e4567-e89b-12d3-a456-426614174000',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        birthday: '1990-01-15',
        location: 'America/New_York',
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });
    });
  });
});
