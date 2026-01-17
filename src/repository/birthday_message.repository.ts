import { BirthdayMessage, MessageStatus } from '../entity/birthday_message.entity';

export interface CreateBirthdayMessageInput {
  userId: string;
  scheduledFor: Date;
  status?: MessageStatus;
}

export interface BirthdayMessageRepository {
  create(input: CreateBirthdayMessageInput): Promise<BirthdayMessage>;
  findById(id: string): Promise<BirthdayMessage | null>;
  findPendingByUserId(userId: string): Promise<BirthdayMessage[]>;
  findDue(): Promise<BirthdayMessage[]>;
  findUnsent(): Promise<BirthdayMessage[]>;
  findByStatus(status: MessageStatus): Promise<BirthdayMessage[]>;
  updateStatus(id: string, status: MessageStatus, error?: string): Promise<void>;
  markAsSent(id: string): Promise<void>;
  incrementAttempts(id: string, error?: string): Promise<void>;
  deleteByUserId(userId: string): Promise<void>;
  delete(id: string): Promise<void>;
  findByUserIdAndYear(userId: string, year: number): Promise<BirthdayMessage | null>;
}
