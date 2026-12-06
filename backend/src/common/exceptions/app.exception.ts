import { HttpException, HttpStatus } from '@nestjs/common';

export class AppException extends HttpException {
  constructor(statusCode: HttpStatus, code: string, message: string) {
    super({ statusCode, message, code }, statusCode);
  }
}
