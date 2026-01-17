import { FastifyRequest, FastifyReply } from 'fastify';
import { UserUsecase, CreateUserInput, UpdateUserInput } from '../../../usecase/user';
import { ValidationError, NotFoundError, ConflictError, AppError } from '../../../pkg/errors';
import { successResponse, errorResponse, createdResponse, noContentResponse } from './response';

interface CreateUserBody {
  firstName: string;
  lastName: string;
  email: string;
  birthday: string;
  location: string;
}

interface UpdateUserBody {
  firstName?: string;
  lastName?: string;
  email?: string;
  birthday?: string;
  location?: string;
}

interface UserParams {
  id: string;
}

export class UserController {
  constructor(private userUsecase: UserUsecase) {}

  async create(
    request: FastifyRequest<{ Body: CreateUserBody }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const input: CreateUserInput = {
        firstName: request.body.firstName,
        lastName: request.body.lastName,
        email: request.body.email,
        birthday: request.body.birthday,
        location: request.body.location,
      };

      const user = await this.userUsecase.create(input);
      createdResponse(reply, user);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async findById(
    request: FastifyRequest<{ Params: UserParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const user = await this.userUsecase.findById(request.params.id);
      successResponse(reply, user);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async findAll(
    _request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const users = await this.userUsecase.findAll();
      successResponse(reply, users);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async update(
    request: FastifyRequest<{ Params: UserParams; Body: UpdateUserBody }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const input: UpdateUserInput = {};

      if (request.body.firstName !== undefined) input.firstName = request.body.firstName;
      if (request.body.lastName !== undefined) input.lastName = request.body.lastName;
      if (request.body.email !== undefined) input.email = request.body.email;
      if (request.body.birthday !== undefined) input.birthday = request.body.birthday;
      if (request.body.location !== undefined) input.location = request.body.location;

      const user = await this.userUsecase.update(request.params.id, input);
      successResponse(reply, user);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async delete(
    request: FastifyRequest<{ Params: UserParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      await this.userUsecase.delete(request.params.id);
      noContentResponse(reply);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  private handleError(error: unknown, reply: FastifyReply): void {
    if (error instanceof ValidationError) {
      const details = error.field ? { field: error.field } : undefined;
      errorResponse(reply, 400, error.message, details);
      return;
    }

    if (error instanceof NotFoundError) {
      errorResponse(reply, 404, error.message);
      return;
    }

    if (error instanceof ConflictError) {
      errorResponse(reply, 409, error.message);
      return;
    }

    if (error instanceof AppError) {
      errorResponse(reply, error.statusCode, error.message);
      return;
    }

    // Unknown error
    const message = error instanceof Error ? error.message : 'Internal server error';
    errorResponse(reply, 500, message);
  }
}
