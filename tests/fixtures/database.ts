import { DataSource } from 'typeorm';
import { User } from '@/entity/user.entity';
import { BirthdayMessage } from '@/entity/birthday-message.entity';
import { migrations } from '@/migrations';

/**
 * Creates a test DataSource with SQLite for fast unit tests
 * This provides an in-memory database that doesn't require a real PostgreSQL connection
 */
export async function createTestDataSource(): Promise<DataSource> {
  const dataSource = new DataSource({
    type: 'sqlite',
    database: ':memory:',
    entities: [User, BirthdayMessage],
    synchronize: true, // Auto-create tables in test environment
    logging: false,
    dropSchema: true, // Clean slate for each test
  });

  await dataSource.initialize();
  return dataSource;
}

/**
 * Creates a test DataSource with real PostgreSQL connection
 * Use this for integration tests that need real PostgreSQL behavior
 */
export async function createPostgresTestDataSource(): Promise<DataSource> {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
    username: process.env.POSTGRES_USER || 'test',
    password: process.env.POSTGRES_PASSWORD || 'test',
    database: process.env.POSTGRES_DATABASE || 'birthday_service_test',
    entities: [User, BirthdayMessage],
    migrations,
    synchronize: false,
    logging: false,
    dropSchema: false,
  });

  await dataSource.initialize();
  return dataSource;
}

/**
 * Clean all data from test tables
 */
export async function cleanDatabase(dataSource: DataSource): Promise<void> {
  const entities = dataSource.entityMetadatas;

  for (const entity of entities) {
    const repository = dataSource.getRepository(entity.name);
    await repository.clear();
  }
}

/**
 * Close the test DataSource
 */
export async function closeTestDataSource(dataSource: DataSource): Promise<void> {
  if (dataSource.isInitialized) {
    await dataSource.destroy();
  }
}
