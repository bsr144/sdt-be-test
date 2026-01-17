import { FastifyReply } from 'fastify';

export interface SuccessResponse<T> {
  success: true;
  data: T;
  message?: string;
}

export interface ErrorResponse {
  success: false;
  error: string;
  details?: unknown;
}

export interface PaginatedResponse<T> {
  success: true;
  data: T[];
  pagination: PaginationInfo;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function successResponse<T>(
  reply: FastifyReply,
  data: T,
  statusCode: number = 200
): FastifyReply {
  return reply.status(statusCode).send({
    success: true,
    data,
  });
}

export function errorResponse(
  reply: FastifyReply,
  statusCode: number,
  message: string,
  details?: unknown
): FastifyReply {
  const response: ErrorResponse = {
    success: false,
    error: message,
  };

  if (details !== undefined) {
    response.details = details;
  }

  return reply.status(statusCode).send(response);
}

export function successWithMessage<T>(
  reply: FastifyReply,
  message: string,
  data: T,
  statusCode: number = 200
): FastifyReply {
  return reply.status(statusCode).send({
    success: true,
    message,
    data,
  });
}

export function createdResponse<T>(reply: FastifyReply, data: T): FastifyReply {
  return reply.status(201).send({
    success: true,
    data,
  });
}

export function noContentResponse(reply: FastifyReply): FastifyReply {
  return reply.status(204).send();
}

export function paginatedResponse<T>(
  reply: FastifyReply,
  data: T[],
  pagination: PaginationInfo
): FastifyReply {
  return reply.status(200).send({
    success: true,
    data,
    pagination,
  });
}
