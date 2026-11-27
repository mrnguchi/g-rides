import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<Request>();
    const response = context.getResponse<Response>();
    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'An unexpected error occurred.';

    if (statusCode < 500 && exception instanceof HttpException) {
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else if ('message' in body) {
        const detail: unknown = body.message;
        if (
          typeof detail === 'string' ||
          (Array.isArray(detail) &&
            detail.every((item: unknown) => typeof item === 'string'))
        ) {
          message = detail;
        }
      }
    }

    // Keep internal failures out of API responses and query strings out of logs.
    if (statusCode >= 500) {
      this.logger.error(
        `${request.method} ${request.path} failed (${statusCode})`,
        // Database exception messages may embed submitted credential fields.
        exception instanceof Error ? exception.name : undefined,
      );
    }

    response.status(statusCode).json({
      statusCode,
      message,
      path: request.path,
      timestamp: new Date().toISOString(),
    });
  }
}
