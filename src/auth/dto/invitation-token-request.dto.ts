import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class InvitationTokenRequestDto {
  @ApiProperty({ example: 'k3Jx...' })
  @IsString()
  @IsNotEmpty()
  token!: string;
}
