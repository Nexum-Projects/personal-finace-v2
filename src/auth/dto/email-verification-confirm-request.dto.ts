import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class EmailVerificationConfirmRequestDto {
  @ApiProperty({ example: '9b5656f2-verification-token' })
  @IsString()
  @IsNotEmpty()
  token!: string;
}
