import { DataSource, Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { User } from '../../entity/user.entity';
import {
  UserRepository,
  CreateUserInput,
  UpdateUserInput,
} from '../../repository/user.repository';

export class PostgresUserRepository implements UserRepository {
  private repository: Repository<User>;

  constructor(private dataSource: DataSource) {
    this.repository = dataSource.getRepository(User);
  }

  async create(input: CreateUserInput): Promise<User> {
    const user = this.repository.create({
      id: uuidv4(),
      ...input,
    });

    return this.repository.save(user);
  }

  async findById(id: string): Promise<User | null> {
    return this.repository.findOne({
      where: { id },
    });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.repository
      .createQueryBuilder('user')
      .where('LOWER(user.email) = LOWER(:email)', { email })
      .getOne();
  }

  async findAll(): Promise<User[]> {
    return this.repository.find({
      order: { createdAt: 'DESC' },
    });
  }

  async findByBirthday(month: number, day: number): Promise<User[]> {
    const users = await this.repository.find();

    return users.filter(user => {
      const birthday = new Date(user.birthday);

      return birthday.getMonth() + 1 === month && birthday.getDate() === day;
    });
  }

  async update(id: string, input: UpdateUserInput): Promise<User> {
    const user = await this.findById(id);

    if (!user) {
      throw new Error(`User with id ${id} not found`);
    }

    if (input.firstName !== undefined) user.firstName = input.firstName;
    if (input.lastName !== undefined) user.lastName = input.lastName;
    if (input.email !== undefined) user.email = input.email;
    if (input.birthday !== undefined) user.birthday = input.birthday;
    if (input.location !== undefined) user.location = input.location;

    return this.repository.save(user);
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete(id);
  }

  async emailExists(email: string, excludeId?: string): Promise<boolean> {
    const query = this.repository
      .createQueryBuilder('user')
      .where('LOWER(user.email) = LOWER(:email)', { email });

    if (excludeId) {
      query.andWhere('user.id != :excludeId', { excludeId });
    }

    const count = await query.getCount();
    return count > 0;
  }
}
