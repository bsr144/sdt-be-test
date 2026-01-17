import { DataSource, Repository, LessThanOrEqual } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { BirthdayMessage, MessageStatus } from '../../entity/birthday_message.entity';
import {
  BirthdayMessageRepository,
  CreateBirthdayMessageInput,
} from '../../repository/birthday_message.repository';

export class PostgresBirthdayMessageRepository implements BirthdayMessageRepository {
  private repository: Repository<BirthdayMessage>;

  constructor(private dataSource: DataSource) {
    this.repository = dataSource.getRepository(BirthdayMessage);
  }

  async create(input: CreateBirthdayMessageInput): Promise<BirthdayMessage> {
    const message = this.repository.create({
      id: uuidv4(),
      userId: input.userId,
      scheduledFor: input.scheduledFor,
      status: input.status || MessageStatus.PENDING,
      attempts: 0,
    });

    return this.repository.save(message);
  }

  async findById(id: string): Promise<BirthdayMessage | null> {
    return this.repository.findOne({
      where: { id },
    });
  }

  async findPendingByUserId(userId: string): Promise<BirthdayMessage[]> {
    return this.repository.find({
      where: {
        userId,
        status: MessageStatus.PENDING,
      },
      order: { scheduledFor: 'ASC' },
    });
  }

  async findDue(): Promise<BirthdayMessage[]> {
    const now = new Date();

    return this.repository.find({
      where: {
        scheduledFor: LessThanOrEqual(now),
        status: MessageStatus.PENDING,
      },
      order: { scheduledFor: 'ASC' },
    });
  }

  async findUnsent(): Promise<BirthdayMessage[]> {
    const now = new Date();

    return this.repository
      .createQueryBuilder('message')
      .where('message.scheduledFor <= :now', { now })
      .andWhere('message.status IN (:...statuses)', {
        statuses: [MessageStatus.PENDING, MessageStatus.FAILED],
      })
      .orderBy('message.scheduledFor', 'ASC')
      .getMany();
  }

  async findByStatus(status: MessageStatus): Promise<BirthdayMessage[]> {
    return this.repository.find({
      where: { status },
      order: { scheduledFor: 'ASC' },
    });
  }

  async updateStatus(id: string, status: MessageStatus, error?: string): Promise<void> {
    const updateData: Partial<BirthdayMessage> = { status };

    if (error !== undefined) {
      updateData.error = error;
    }

    await this.repository.update(id, updateData);
  }

  async markAsSent(id: string): Promise<void> {
    await this.repository.update(id, {
      status: MessageStatus.SENT,
      sentAt: new Date(),
      error: null,
    });
  }

  async incrementAttempts(id: string, error?: string): Promise<void> {
    const message = await this.findById(id);

    if (message) {
      message.attempts += 1;
      message.lastAttemptAt = new Date();

      if (error !== undefined) {
        message.error = error;
      }

      await this.repository.save(message);
    }
  }

  async deleteByUserId(userId: string): Promise<void> {
    await this.repository.delete({ userId });
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete(id);
  }

  async findByUserIdAndYear(userId: string, year: number): Promise<BirthdayMessage | null> {
    const startOfYear = new Date(year, 0, 1);
    const endOfYear = new Date(year, 11, 31, 23, 59, 59, 999);

    return this.repository
      .createQueryBuilder('message')
      .where('message.userId = :userId', { userId })
      .andWhere('message.scheduledFor >= :startOfYear', { startOfYear })
      .andWhere('message.scheduledFor <= :endOfYear', { endOfYear })
      .getOne();
  }
}
