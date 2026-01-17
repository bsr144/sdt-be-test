import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';

export enum MessageStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  SENT = 'sent',
  FAILED = 'failed',
}

@Entity('birthday_messages')
export class BirthdayMessage {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'scheduled_for', type: 'datetime' })
  scheduledFor!: Date;

  @Column({
    type: 'varchar',
    length: 20,
    default: MessageStatus.PENDING,
  })
  status: MessageStatus = MessageStatus.PENDING;

  @Column({ type: 'int', default: 0 })
  attempts: number = 0;

  @Column({ name: 'last_attempt_at', type: 'datetime', nullable: true })
  lastAttemptAt: Date | null = null;

  @Column({ name: 'sent_at', type: 'datetime', nullable: true })
  sentAt: Date | null = null;

  @Column({ type: 'text', nullable: true })
  error: string | null = null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  incrementAttempts(): void {
    this.attempts += 1;
    this.lastAttemptAt = new Date();
  }

  isPending(): boolean {
    return this.status === MessageStatus.PENDING;
  }

  isProcessing(): boolean {
    return this.status === MessageStatus.PROCESSING;
  }

  isSent(): boolean {
    return this.status === MessageStatus.SENT;
  }

  isFailed(): boolean {
    return this.status === MessageStatus.FAILED;
  }

  markAsSent(): void {
    this.status = MessageStatus.SENT;
    this.sentAt = new Date();
    this.error = null;
  }

  markAsFailed(error: string): void {
    this.status = MessageStatus.FAILED;
    this.error = error;
  }

  markAsProcessing(): void {
    this.status = MessageStatus.PROCESSING;
  }

  canRetry(maxAttempts: number): boolean {
    return this.attempts < maxAttempts;
  }

  toJSON(): Record<string, unknown> {
    return {
      id: this.id,
      userId: this.userId,
      scheduledFor: this.scheduledFor?.toISOString(),
      status: this.status,
      attempts: this.attempts,
      lastAttemptAt: this.lastAttemptAt?.toISOString() ?? null,
      sentAt: this.sentAt?.toISOString() ?? null,
      error: this.error,
      createdAt: this.createdAt?.toISOString(),
      updatedAt: this.updatedAt?.toISOString(),
    };
  }
}
