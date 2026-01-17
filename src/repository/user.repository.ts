import { User } from '../entity/user.entity';

export interface CreateUserInput {
  firstName: string;
  lastName: string;
  email: string;
  birthday: Date;
  location: string;
}

export interface UpdateUserInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  birthday?: Date;
  location?: string;
}

export interface UserRepository {
  create(input: CreateUserInput): Promise<User>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findAll(): Promise<User[]>;
  findByBirthday(month: number, day: number): Promise<User[]>;
  update(id: string, input: UpdateUserInput): Promise<User>;
  delete(id: string): Promise<void>;
  emailExists(email: string, excludeId?: string): Promise<boolean>;
}
