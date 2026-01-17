import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { PostgresConfig } from '../config/infra';
import { Logger } from '../pkg/logger';

export async function createDataSource(
  config: PostgresConfig,
  logger?: Logger,
  entities: DataSourceOptions['entities'] = []
): Promise<DataSource> {
  const options: DataSourceOptions = {
    type: 'postgres',
    host: config.host,
    port: config.port,
    username: config.username,
    password: config.password,
    database: config.database,
    entities,
    synchronize: false, 
    logging: false,
    poolSize: 25,
    extra: {
      max: 25,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    },
  };

  const dataSource = new DataSource(options);

  try {
    await dataSource.initialize();
    logger?.info('Successfully connected to PostgreSQL', {
      host: config.host,
      port: config.port,
      database: config.database,
    });
    return dataSource;
  } catch (error) {
    logger?.error('Failed to connect to PostgreSQL', {
      host: config.host,
      port: config.port,
      database: config.database,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

export async function closeDataSource(
  dataSource: DataSource,
  logger?: Logger
): Promise<void> {
  if (dataSource.isInitialized) {
    await dataSource.destroy();
    logger?.info('PostgreSQL connection closed');
  }
}

export async function createDataSourceWithMigrations(
  config: PostgresConfig,
  entities: DataSourceOptions['entities'] = [],
  migrations: DataSourceOptions['migrations'] = [],
  logger?: Logger
): Promise<DataSource> {
  const options: DataSourceOptions = {
    type: 'postgres',
    host: config.host,
    port: config.port,
    username: config.username,
    password: config.password,
    database: config.database,
    entities,
    migrations,
    synchronize: false,
    logging: false,
    migrationsRun: false,
    poolSize: 25,
    extra: {
      max: 25,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    },
  };

  const dataSource = new DataSource(options);

  try {
    await dataSource.initialize();
    logger?.info('Successfully connected to PostgreSQL with migrations support', {
      host: config.host,
      database: config.database,
    });
    return dataSource;
  } catch (error) {
    logger?.error('Failed to connect to PostgreSQL', {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

export async function runMigrations(
  dataSource: DataSource,
  logger?: Logger
): Promise<void> {
  try {
    const migrations = await dataSource.runMigrations();
    logger?.info('Migrations completed', {
      count: migrations.length,
      migrations: migrations.map((m) => m.name),
    });
  } catch (error) {
    logger?.error('Migration failed', {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}
