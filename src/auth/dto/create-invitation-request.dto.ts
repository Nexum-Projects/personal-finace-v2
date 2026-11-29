import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, MaxLength } from 'class-validator';

export class CreateInvitationRequestDto {
  @ApiProperty({ example: 'persona@example.com' })
  @IsEmail()
  @MaxLength(255)
  email!: string;
}
