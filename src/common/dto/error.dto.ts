import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ErrorCode } from '../enums/error-code.enum';

export class ErrorDto {
  @ApiProperty({
    enum: ErrorCode,
    example: ErrorCode.BAD_REQUEST,
  })
  code: ErrorCode;

  @ApiProperty({
    example: 'Request validation failed',
  })
  message: string;

  @ApiProperty({
    example: 400,
  })
  statusCode: number;

  @ApiProperty({
    example: 'BAD_REQUEST',
  })
  type: string;

  @ApiPropertyOptional({
    example: { field: 'email', issue: 'must be a valid email' },
    nullable: true,
  })
  details: Record<string, unknown> | null;

  constructor(
    code: ErrorCode,
    message: string,
    statusCode: number,
    type: string,
    details: Record<string, unknown> | null = null,
  ) {
    this.code = code;
    this.message = message;
    this.statusCode = statusCode;
    this.type = type;
    this.details = details;
  }
}
