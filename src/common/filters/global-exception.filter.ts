import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { ErrorDto } from '../dto/error.dto';
import { ErrorCode } from '../enums/error-code.enum';
import { AppBadRequestException } from '../exceptions/bad-request.exception';
import { InsufficientFundsException } from '../exceptions/insufficient-funds.exception';
import { AppNotFoundException } from '../exceptions/not-found.exception';
import { AppUnauthorizedException } from '../exceptions/unauthorized.exception';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse();

    const payload = this.toErrorDto(exception);
    response.status(payload.statusCode).json(payload);
  }

  private toErrorDto(exception: unknown): ErrorDto {
    if (exception instanceof AppUnauthorizedException) {
      return this.build(
        HttpStatus.UNAUTHORIZED,
        ErrorCode.UNAUTHORIZED,
        exception.message || 'Unauthorized',
      );
    }

    if (exception instanceof AppNotFoundException) {
      return this.build(
        HttpStatus.NOT_FOUND,
        ErrorCode.NOT_FOUND_RESOURCE,
        exception.message || 'Resource not found',
      );
    }

    if (exception instanceof AppBadRequestException) {
      return this.build(
        HttpStatus.BAD_REQUEST,
        ErrorCode.BAD_REQUEST,
        exception.message || 'Bad request',
      );
    }

    if (exception instanceof InsufficientFundsException) {
      return this.build(
        HttpStatus.BAD_REQUEST,
        ErrorCode.BAD_REQUEST_INSUFFICIENT_FUNDS,
        exception.message,
        {
          currentBalanceCents: exception.currentBalanceCents,
          amountCents: exception.amountCents,
        },
      );
    }

    if (exception instanceof BadRequestException) {
      const response = exception.getResponse();
      const details =
        typeof response === 'object' && response !== null
          ? (response as Record<string, unknown>)
          : null;

      return this.build(
        HttpStatus.BAD_REQUEST,
        ErrorCode.BAD_REQUEST_VALIDATION_ERROR,
        'Request validation failed',
        details,
      );
    }

    if (exception instanceof QueryFailedError) {
      const driverError = exception.driverError as
        | { code?: string; detail?: string; message?: string }
        | undefined;

      const errorCode =
        driverError?.code === '23505'
          ? ErrorCode.CONFLICT_UNIQUE_CONSTRAINT_VIOLATION
          : driverError?.code === '23503'
            ? ErrorCode.CONFLICT_FOREIGN_KEY_VIOLATION
            : ErrorCode.CONFLICT_DATA_INTEGRITY_VIOLATION;

      return this.build(
        HttpStatus.CONFLICT,
        errorCode,
        driverError?.message ?? 'Data integrity violation',
        driverError
          ? {
              sqlState: driverError.code,
              sqlMessage: driverError.detail ?? driverError.message,
            }
          : null,
      );
    }

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const response = exception.getResponse();
      const message =
        typeof response === 'object' && response !== null
          ? ((response as Record<string, unknown>).message as string) ??
            exception.message
          : exception.message;

      return this.build(
        statusCode,
        statusCode === HttpStatus.FORBIDDEN
          ? ErrorCode.FORBIDDEN_ACCESS_DENIED
          : ErrorCode.INTERNAL_SERVER_ERROR_UNEXPECTED,
        message,
        typeof response === 'object' && response !== null
          ? (response as Record<string, unknown>)
          : null,
      );
    }

    if (exception instanceof Error) {
      return this.build(
        HttpStatus.BAD_REQUEST,
        this.mapRuntimeErrorCode(exception.message),
        exception.message || 'Unexpected error',
      );
    }

    return this.build(
      HttpStatus.INTERNAL_SERVER_ERROR,
      ErrorCode.INTERNAL_SERVER_ERROR_UNEXPECTED,
      'An unexpected error occurred',
    );
  }

  private mapRuntimeErrorCode(message: string): ErrorCode {
    if (message.includes('Username already exists')) {
      return ErrorCode.CONFLICT_USERNAME_ALREADY_EXISTS;
    }
    if (message.includes('Email already exists')) {
      return ErrorCode.CONFLICT_EMAIL_ALREADY_EXISTS;
    }
    if (message.includes('Invalid credentials')) {
      return ErrorCode.BAD_REQUEST_INVALID_CREDENTIALS;
    }
    if (message.includes('account is inactive')) {
      return ErrorCode.BAD_REQUEST_ACCOUNT_INACTIVE;
    }
    if (message.includes('Invitation is invalid')) {
      return ErrorCode.BAD_REQUEST_INVITATION_INVALID;
    }
    if (message.includes('account is not verified')) {
      return ErrorCode.BAD_REQUEST_ACCOUNT_NOT_VERIFIED;
    }
    if (
      message.includes('Insufficient funds') ||
      message.includes('negative balance')
    ) {
      return ErrorCode.BAD_REQUEST_INSUFFICIENT_FUNDS;
    }
    if (message.includes('not found')) {
      return ErrorCode.NOT_FOUND_RESOURCE;
    }

    return ErrorCode.BAD_REQUEST_RUNTIME_EXCEPTION;
  }

  private build(
    statusCode: number,
    code: ErrorCode,
    message: string,
    details: Record<string, unknown> | null = null,
  ): ErrorDto {
    return new ErrorDto(code, message, statusCode, HttpStatus[statusCode], details);
  }
}
