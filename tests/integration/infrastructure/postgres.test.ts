import { DataSource } from 'typeorm';
import { createDataSource, closeDataSource } from '@/infrastructure/postgres';
import { PostgresConfigImpl } from '@/config/infra';

// Skip tests if no database is available
const describeWithDb = process.env.SKIP_DB_TESTS ? describe.skip : describe;

describeWithDb('PostgreSQL Infrastructure', () => {
  let dataSource: DataSource | undefined;

  // Use postgres-test container (port 5433) for integration tests
  const testConfig = new PostgresConfigImpl(
    process.env.POSTGRES_TEST_HOST || process.env.POSTGRES_HOST || 'localhost',
    parseInt(process.env.POSTGRES_TEST_PORT || '5433', 10),
    process.env.POSTGRES_TEST_USER || 'test',
    process.env.POSTGRES_TEST_PASSWORD || 'test',
    process.env.POSTGRES_TEST_DATABASE || 'birthday_service_test'
  );

  afterEach(async () => {
    if (dataSource?.isInitialized) {
      await closeDataSource(dataSource);
      dataSource = undefined;
    }
  });

  it('should connect to database successfully', async () => {
    dataSource = await createDataSource(testConfig);

    expect(dataSource).toBeDefined();
    expect(dataSource!.isInitialized).toBe(true);
  });

  it('should execute raw query', async () => {
    dataSource = await createDataSource(testConfig);

    const result = await dataSource!.query('SELECT 1 as value');

    expect(result).toEqual([{ value: 1 }]);
  });

  it('should close connection gracefully', async () => {
    dataSource = await createDataSource(testConfig);
    expect(dataSource!.isInitialized).toBe(true);

    await closeDataSource(dataSource!);

    expect(dataSource!.isInitialized).toBe(false);
  });

  it('should handle connection errors gracefully', async () => {
    const badConfig = new PostgresConfigImpl(
      'invalid-host-that-does-not-exist',
      5432,
      'test',
      'test',
      'test'
    );

    await expect(createDataSource(badConfig)).rejects.toThrow();
  });

  it('should return connection options', async () => {
    dataSource = await createDataSource(testConfig);

    expect(dataSource!.options.type).toBe('postgres');
    // TypeORM DataSourceOptions is a union type, cast to access postgres-specific props
    const options = dataSource!.options as { host: string; port: number };
    expect(options.host).toBe(testConfig.host);
    expect(options.port).toBe(testConfig.port);
  });
});

// Unit tests that don't require a database
describe('PostgreSQL Infrastructure Unit', () => {
  it('should generate correct DSN', () => {
    const config = new PostgresConfigImpl(
      'localhost',
      5432,
      'user',
      'pass',
      'mydb'
    );

    expect(config.getDSN()).toBe('postgresql://user:pass@localhost:5432/mydb');
  });
});
