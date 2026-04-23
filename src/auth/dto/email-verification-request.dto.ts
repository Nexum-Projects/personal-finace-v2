import { IsEmail, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class EmailVerificationRequestDto {
  @ApiProperty({ example: 'daniel@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email!: string;
}
