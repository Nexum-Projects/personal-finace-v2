import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserEntity } from '../../database/entities';

export class AuthResponseDto {
  @ApiProperty({
    example: 'Login successful',
  })
  public readonly message: string;

  @ApiPropertyOptional({
    example: 'a9cbf2b4-6ef7-4b4d-9c31-a30dd5f7ef1b',
    nullable: true,
  })
  public readonly userId: string | null;

  @ApiPropertyOptional({
    example: 'daniel123',
    nullable: true,
  })
  public readonly username: string | null;

  @ApiPropertyOptional({
    example: 'daniel@example.com',
    nullable: true,
  })
  public readonly email: string | null;

  @ApiPropertyOptional({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9',
    nullable: true,
  })
  public readonly token: string | null;

  constructor(
    message: string,
    user?: UserEntity | null,
    token?: string | null,
  ) {
    this.message = message;
    this.userId = user?.id ?? null;
    this.username = user?.username ?? null;
    this.email = user?.email ?? null;
    this.token = token ?? null;
  }
}
