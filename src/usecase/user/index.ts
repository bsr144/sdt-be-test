import { User } from '../../entity/user.entity';
import { UserRepository } from '../../repository/user.repository';
import { BirthdayMessageRepository } from '../../repository/birthday_message.repository';
import { ValidationError, NotFoundError, ConflictError } from '../../pkg/errors';
import { isValidTimezone } from '../../pkg/timezone';

export interface CreateUserInput {
  firstName: string;
  lastName: string;
  email: string;
  birthday: string; // ISO date string (YYYY-MM-DD)
  location: string; // IANA timezone
}

export interface UpdateUserInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  birthday?: string;
  location?: string;
}

export interface BirthdayUsecase {
  scheduleMessage(user: User): Promise<void>;
  rescheduleMessage(user: User): Promise<void>;
  cancelMessage(userId: string): Promise<void>;
}

export interface UserUsecase {
  create(input: CreateUserInput): Promise<User>;
  findById(id: string): Promise<User>;
  findAll(): Promise<User[]>;
  update(id: string, input: UpdateUserInput): Promise<User>;
  delete(id: string): Promise<void>;
}

class UserUsecaseImpl implements UserUsecase {
  constructor(
    private userRepo: UserRepository,
    private messageRepo: BirthdayMessageRepository,
    private birthdayUsecase: BirthdayUsecase
  ) {}

  async create(input: CreateUserInput): Promise<User> {
    // Trim input fields
    const trimmedInput = {
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      email: input.email.trim().toLowerCase(),
      birthday: input.birthday,
      location: input.location,
    };

    // Validate input
    this.validateCreateInput(trimmedInput);

    // Check for duplicate email
    const emailExists = await this.userRepo.emailExists(trimmedInput.email);
    if (emailExists) {
      throw new ConflictError('User', 'Email already exists', 'email');
    }

    // Parse birthday
    const birthdayDate = new Date(trimmedInput.birthday);

    // Create user
    const user = await this.userRepo.create({
      firstName: trimmedInput.firstName,
      lastName: trimmedInput.lastName,
      email: trimmedInput.email,
      birthday: birthdayDate,
      location: trimmedInput.location,
    });

    // Schedule birthday message
    await this.birthdayUsecase.scheduleMessage(user);

    return user;
  }

  async findById(id: string): Promise<User> {
    const user = await this.userRepo.findById(id);
    if (!user) {
      throw new NotFoundError('User', id);
    }
    return user;
  }

  async findAll(): Promise<User[]> {
    return this.userRepo.findAll();
  }

  async update(id: string, input: UpdateUserInput): Promise<User> {
    // Check if user exists
    const existingUser = await this.userRepo.findById(id);
    if (!existingUser) {
      throw new NotFoundError('User', id);
    }

    // Validate input
    await this.validateUpdateInput(id, input);

    // Track if we need to reschedule
    const needsReschedule =
      (input.birthday !== undefined && input.birthday !== existingUser.birthday.toISOString().split('T')[0]) ||
      (input.location !== undefined && input.location !== existingUser.location);

    // Prepare update data
    const updateData: any = {};
    if (input.firstName !== undefined) updateData.firstName = input.firstName.trim();
    if (input.lastName !== undefined) updateData.lastName = input.lastName.trim();
    if (input.email !== undefined) updateData.email = input.email.trim().toLowerCase();
    if (input.birthday !== undefined) updateData.birthday = new Date(input.birthday);
    if (input.location !== undefined) updateData.location = input.location;

    // Update user
    const updatedUser = await this.userRepo.update(id, updateData);

    // Reschedule birthday message if needed
    if (needsReschedule) {
      await this.birthdayUsecase.rescheduleMessage(updatedUser);
    }

    return updatedUser;
  }

  async delete(id: string): Promise<void> {
    // Check if user exists
    const user = await this.userRepo.findById(id);
    if (!user) {
      throw new NotFoundError('User', id);
    }

    // Delete messages first (to maintain referential integrity)
    await this.messageRepo.deleteByUserId(id);

    // Delete user
    await this.userRepo.delete(id);
  }

  private validateCreateInput(input: CreateUserInput): void {
    // Validate required fields
    if (!input.firstName || input.firstName.trim() === '') {
      throw new ValidationError('First name is required', 'firstName');
    }
    if (!input.lastName || input.lastName.trim() === '') {
      throw new ValidationError('Last name is required', 'lastName');
    }
    if (!input.email || input.email.trim() === '') {
      throw new ValidationError('Email is required', 'email');
    }

    // Validate email format
    if (!this.isValidEmail(input.email)) {
      throw new ValidationError('Invalid email format', 'email');
    }

    // Validate timezone
    if (!isValidTimezone(input.location)) {
      throw new ValidationError('Invalid timezone', 'location');
    }

    // Validate birthday
    this.validateBirthday(input.birthday);
  }

  private async validateUpdateInput(userId: string, input: UpdateUserInput): Promise<void> {
    // Validate email if provided
    if (input.email !== undefined) {
      if (!this.isValidEmail(input.email)) {
        throw new ValidationError('Invalid email format', 'email');
      }

      // Check for duplicate email (excluding current user)
      const emailExists = await this.userRepo.emailExists(input.email.trim().toLowerCase(), userId);
      if (emailExists) {
        throw new ConflictError('User', 'Email already exists', 'email');
      }
    }

    // Validate timezone if provided
    if (input.location !== undefined) {
      if (!isValidTimezone(input.location)) {
        throw new ValidationError('Invalid timezone', 'location');
      }
    }

    // Validate birthday if provided
    if (input.birthday !== undefined) {
      this.validateBirthday(input.birthday);
    }
  }

  private validateBirthday(birthday: string): void {
    const date = new Date(birthday);

    // Check if valid date
    if (isNaN(date.getTime())) {
      throw new ValidationError('Invalid birthday format', 'birthday');
    }

    // Check if in the past
    if (date >= new Date()) {
      throw new ValidationError('Birthday must be in the past', 'birthday');
    }
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email.trim());
  }
}

export function newUserUsecase(
  userRepo: UserRepository,
  messageRepo: BirthdayMessageRepository,
  birthdayUsecase: BirthdayUsecase
): UserUsecase {
  return new UserUsecaseImpl(userRepo, messageRepo, birthdayUsecase);
}
