import { DataSource } from 'typeorm';
import { User } from '@/entity/user.entity';
import { BirthdayMessage } from '@/entity/birthday_message.entity';

/**
 * Create an in-memory test database for E2E tests
 */
export async function createE2EDataSource(): Promise<DataSource> {
  const dataSource = new DataSource({
    type: 'better-sqlite3',
    database: ':memory:',
    entities: [User, BirthdayMessage],
    synchronize: true,
    logging: false,
  });

  await dataSource.initialize();
  return dataSource;
}

/**
 * Clean up all test data
 */
export async function cleanupDatabase(dataSource: DataSource): Promise<void> {
  await dataSource.query('DELETE FROM birthday_messages');
  await dataSource.query('DELETE FROM users');
}

/**
 * Create a mock email service that tracks sent emails
 */
export function createMockEmailService() {
  const sentEmails: Array<{ email: string; firstName: string; lastName: string }> = [];

  return {
    sendBirthdayMessage: jest.fn().mockImplementation(
      async (email: string, firstName: string, lastName: string) => {
        sentEmails.push({ email, firstName, lastName });
        return Promise.resolve();
      }
    ),
    getSentEmails: () => sentEmails,
    clearSentEmails: () => {
      sentEmails.length = 0;
    },
  };
}

/**
 * Create a mock lock manager
 */
export function createMockLockManager() {
  return {
    acquire: jest.fn().mockResolvedValue({
      release: jest.fn().mockResolvedValue(true),
    }),
  };
}

/**
 * Helper to create a user with specific birthday
 */
export function createTestUserData(overrides: Partial<{
  firstName: string;
  lastName: string;
  email: string;
  birthday: Date;
  location: string;
}> = {}) {
  return {
    firstName: overrides.firstName || 'John',
    lastName: overrides.lastName || 'Doe',
    email: overrides.email || `test-${Date.now()}@example.com`,
    birthday: overrides.birthday || new Date('1990-01-15'),
    location: overrides.location || 'America/New_York',
  };
}

/**
 * Mock the current date for testing
 * Uses jest.useFakeTimers for reliable date mocking
 */
export function mockDate(date: Date): () => void {
  jest.useFakeTimers();
  jest.setSystemTime(date);

  return () => {
    jest.useRealTimers();
  };
}
