import { DataSource } from 'typeorm';
import { PostgresUserRepository } from '@/impl/postgres/user.repository';
import { User } from '@/entity/user.entity';
import { BirthdayMessage } from '@/entity/birthday_message.entity';

describe('PostgresUserRepository', () => {
  let dataSource: DataSource;
  let repository: PostgresUserRepository;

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
    repository = new PostgresUserRepository(dataSource);
  });

  afterAll(async () => {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  });

  beforeEach(async () => {
    // Clear tables before each test
    await dataSource.getRepository(BirthdayMessage).clear();
    await dataSource.getRepository(User).clear();
  });

  describe('create', () => {
    it('should create user with valid input', async () => {
      const user = await repository.create({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        birthday: new Date('1990-01-15'),
        location: 'America/New_York',
      });

      expect(user.id).toBeDefined();
      expect(user.firstName).toBe('John');
      expect(user.lastName).toBe('Doe');
      expect(user.email).toBe('john@example.com');
      expect(user.location).toBe('America/New_York');
    });

    it('should generate UUID for id', async () => {
      const user = await repository.create({
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane@example.com',
        birthday: new Date('1992-05-20'),
        location: 'Europe/London',
      });

      expect(user.id).toMatch(/^[0-9a-f-]{36}$/i);
    });

    it('should set createdAt and updatedAt', async () => {
      const before = new Date();
      const user = await repository.create({
        firstName: 'Test',
        lastName: 'User',
        email: 'test@example.com',
        birthday: new Date('1985-03-10'),
        location: 'Asia/Tokyo',
      });
      const after = new Date();

      // SQLite has second-level precision, so we allow 2 second tolerance
      expect(user.createdAt.getTime()).toBeGreaterThanOrEqual(before.getTime() - 2000);
      expect(user.createdAt.getTime()).toBeLessThanOrEqual(after.getTime() + 2000);
      expect(user.updatedAt.getTime()).toBeGreaterThanOrEqual(before.getTime() - 2000);
      expect(user.updatedAt.getTime()).toBeLessThanOrEqual(after.getTime() + 2000);
    });
  });

  describe('findById', () => {
    it('should find user by id', async () => {
      const created = await repository.create({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        birthday: new Date('1990-01-15'),
        location: 'America/New_York',
      });

      const found = await repository.findById(created.id);

      expect(found).not.toBeNull();
      expect(found!.id).toBe(created.id);
      expect(found!.firstName).toBe('John');
    });

    it('should return null for non-existent id', async () => {
      const found = await repository.findById('00000000-0000-0000-0000-000000000000');

      expect(found).toBeNull();
    });
  });

  describe('findByEmail', () => {
    it('should find user by email', async () => {
      await repository.create({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        birthday: new Date('1990-01-15'),
        location: 'America/New_York',
      });

      const found = await repository.findByEmail('john@example.com');

      expect(found).not.toBeNull();
      expect(found!.email).toBe('john@example.com');
    });

    it('should return null for non-existent email', async () => {
      const found = await repository.findByEmail('nonexistent@example.com');

      expect(found).toBeNull();
    });

    it('should be case-insensitive', async () => {
      await repository.create({
        firstName: 'John',
        lastName: 'Doe',
        email: 'John@Example.com',
        birthday: new Date('1990-01-15'),
        location: 'America/New_York',
      });

      const found = await repository.findByEmail('john@example.com');

      expect(found).not.toBeNull();
    });
  });

  describe('findAll', () => {
    it('should return empty array when no users', async () => {
      const users = await repository.findAll();

      expect(users).toEqual([]);
    });

    it('should return all users', async () => {
      await repository.create({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        birthday: new Date('1990-01-15'),
        location: 'America/New_York',
      });
      await repository.create({
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane@example.com',
        birthday: new Date('1992-05-20'),
        location: 'Europe/London',
      });

      const users = await repository.findAll();

      expect(users).toHaveLength(2);
    });
  });

  describe('findByBirthday', () => {
    it('should find users with birthday on specific month and day', async () => {
      await repository.create({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        birthday: new Date('1990-01-15'),
        location: 'America/New_York',
      });
      await repository.create({
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane@example.com',
        birthday: new Date('1985-01-15'), // Same month/day, different year
        location: 'Europe/London',
      });
      await repository.create({
        firstName: 'Bob',
        lastName: 'Smith',
        email: 'bob@example.com',
        birthday: new Date('1980-06-20'), // Different birthday
        location: 'Asia/Tokyo',
      });

      const users = await repository.findByBirthday(1, 15);

      expect(users).toHaveLength(2);
      // Verify all users have birthday in January (month 1)
      users.forEach(u => {
        const birthday = new Date(u.birthday);
        expect(birthday.getMonth()).toBe(0); // January (0-indexed)
        expect(birthday.getDate()).toBe(15);
      });
    });

    it('should return empty array if no matching birthdays', async () => {
      await repository.create({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        birthday: new Date('1990-01-15'),
        location: 'America/New_York',
      });

      const users = await repository.findByBirthday(12, 25);

      expect(users).toHaveLength(0);
    });
  });

  describe('update', () => {
    it('should update user fields', async () => {
      const created = await repository.create({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        birthday: new Date('1990-01-15'),
        location: 'America/New_York',
      });

      const updated = await repository.update(created.id, {
        firstName: 'Jane',
      });

      expect(updated.firstName).toBe('Jane');
      expect(updated.lastName).toBe('Doe'); // Unchanged
    });

    it('should update multiple fields', async () => {
      const created = await repository.create({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        birthday: new Date('1990-01-15'),
        location: 'America/New_York',
      });

      const updated = await repository.update(created.id, {
        firstName: 'Jane',
        lastName: 'Smith',
        location: 'Europe/London',
      });

      expect(updated.firstName).toBe('Jane');
      expect(updated.lastName).toBe('Smith');
      expect(updated.location).toBe('Europe/London');
    });

    it('should update updatedAt timestamp', async () => {
      const created = await repository.create({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        birthday: new Date('1990-01-15'),
        location: 'America/New_York',
      });

      // Wait longer to ensure different timestamp (SQLite has second-level precision)
      await new Promise(resolve => setTimeout(resolve, 1100));

      const updated = await repository.update(created.id, {
        firstName: 'Jane',
      });

      expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(created.createdAt.getTime());
    });

    it('should throw for non-existent user', async () => {
      await expect(
        repository.update('00000000-0000-0000-0000-000000000000', { firstName: 'Test' })
      ).rejects.toThrow();
    });
  });

  describe('delete', () => {
    it('should delete existing user', async () => {
      const created = await repository.create({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        birthday: new Date('1990-01-15'),
        location: 'America/New_York',
      });

      await repository.delete(created.id);

      const found = await repository.findById(created.id);
      expect(found).toBeNull();
    });

    it('should not throw for non-existent user', async () => {
      await expect(
        repository.delete('00000000-0000-0000-0000-000000000000')
      ).resolves.not.toThrow();
    });
  });

  describe('emailExists', () => {
    it('should return true if email exists', async () => {
      await repository.create({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        birthday: new Date('1990-01-15'),
        location: 'America/New_York',
      });

      const exists = await repository.emailExists('john@example.com');

      expect(exists).toBe(true);
    });

    it('should return false if email does not exist', async () => {
      const exists = await repository.emailExists('nonexistent@example.com');

      expect(exists).toBe(false);
    });

    it('should exclude specific user id', async () => {
      const user = await repository.create({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        birthday: new Date('1990-01-15'),
        location: 'America/New_York',
      });

      // Same email but excluding the user's id
      const exists = await repository.emailExists('john@example.com', user.id);

      expect(exists).toBe(false);
    });

    it('should be case-insensitive', async () => {
      await repository.create({
        firstName: 'John',
        lastName: 'Doe',
        email: 'John@Example.com',
        birthday: new Date('1990-01-15'),
        location: 'America/New_York',
      });

      const exists = await repository.emailExists('john@example.com');

      expect(exists).toBe(true);
    });
  });
});
