export interface PostgresConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;

  getDSN(): string;
}

export class PostgresConfigImpl implements PostgresConfig {
  constructor(
    public host: string,
    public port: number,
    public username: string,
    public password: string,
    public database: string
  ) {}

  getDSN(): string {
    return `postgresql://${this.username}:${this.password}@${this.host}:${this.port}/${this.database}`;
  }
}

export interface RedisConfig {
  host: string;
  port: number;
  password: string;
  db: number;

  getAddress(): string;
}

export class RedisConfigImpl implements RedisConfig {
  constructor(
    public host: string,
    public port: number,
    public password: string,
    public db: number
  ) {}

  getAddress(): string {
    return `${this.host}:${this.port}`;
  }
}

export interface EmailConfig {
  serviceUrl: string;
  maxRetries: number;
}

export interface InfraConfig {
  postgres: PostgresConfig;
  redis: RedisConfig;
}
