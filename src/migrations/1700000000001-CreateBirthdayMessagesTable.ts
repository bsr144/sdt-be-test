import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from 'typeorm';

export class CreateBirthdayMessagesTable1700000000001 implements MigrationInterface {
  name = 'CreateBirthdayMessagesTable1700000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'birthday_messages',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            default: 'uuid_generate_v4()',
          },
          {
            name: 'user_id',
            type: 'uuid',
          },
          {
            name: 'scheduled_for',
            type: 'timestamptz',
          },
          {
            name: 'status',
            type: 'varchar',
            length: '20',
            default: "'pending'",
          },
          {
            name: 'attempts',
            type: 'int',
            default: 0,
          },
          {
            name: 'last_attempt_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'sent_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'error',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'created_at',
            type: 'timestamptz',
            default: 'now()',
          },
          {
            name: 'updated_at',
            type: 'timestamptz',
            default: 'now()',
          },
        ],
      }),
      true
    );

    await queryRunner.createForeignKey(
      'birthday_messages',
      new TableForeignKey({
        name: 'fk_birthday_messages_user',
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      })
    );

    await queryRunner.createIndex(
      'birthday_messages',
      new TableIndex({
        name: 'idx_messages_user_id',
        columnNames: ['user_id'],
      })
    );

    await queryRunner.createIndex(
      'birthday_messages',
      new TableIndex({
        name: 'idx_messages_scheduled',
        columnNames: ['scheduled_for', 'status'],
      })
    );

    await queryRunner.createIndex(
      'birthday_messages',
      new TableIndex({
        name: 'idx_messages_status',
        columnNames: ['status'],
      })
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropIndex('birthday_messages', 'idx_messages_status');
    await queryRunner.dropIndex('birthday_messages', 'idx_messages_scheduled');
    await queryRunner.dropIndex('birthday_messages', 'idx_messages_user_id');
    await queryRunner.dropForeignKey('birthday_messages', 'fk_birthday_messages_user');
    await queryRunner.dropTable('birthday_messages');
  }
}
