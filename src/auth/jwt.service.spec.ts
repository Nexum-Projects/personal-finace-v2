import { randomBytes } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { JwtService } from './jwt.service';
import { UserEntity } from '../database/entities';

describe('JWT access token validation', () => {
  const user = Object.assign(new UserEntity(), {
    id: 'budget-test-user',
    username: 'budget-test',
    isActive: true,
  });

  it('returns the user ID only for the access token', () => {
    const jwtService = new JwtService(
      new ConfigService({ JWT_SECRET: randomBytes(32).toString('base64') }),
    );

    expect(jwtService.extractAccessUserId(jwtService.generateToken(user))).toBe(
      user.id,
    );
    expect(() =>
      jwtService.extractAccessUserId(jwtService.generateRefreshToken(user)),
    ).toThrow('Invalid access token');
  });
});
