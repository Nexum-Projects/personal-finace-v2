import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { AppJwtPayload } from './interfaces/jwt-payload.interface';
import { UserEntity } from '../database/entities';

@Injectable()
export class JwtService {
  constructor(private readonly configService: ConfigService) {}

  generateToken(user: UserEntity): string {
    return this.buildToken(
      user,
      'access',
      this.getExpiration('JWT_EXPIRATION', 900000),
    );
  }

  generateRefreshToken(user: UserEntity): string {
    return this.buildToken(
      user,
      'refresh',
      this.getExpiration('JWT_REFRESH_EXPIRATION', 604800000),
    );
  }

  extractAccessUserId(token: string): string {
    return this.verify(token, 'access').jti;
  }

  /** Returns the refresh token's user ID and the password stamp it was issued for. */
  extractRefreshClaims(token: string): {
    userId: string;
    passwordStamp: string;
  } {
    const claims = this.verify(token, 'refresh');
    return { userId: claims.jti, passwordStamp: claims.pwd ?? '' };
  }

  private verify(
    token: string,
    tokenUse: AppJwtPayload['tokenUse'],
  ): AppJwtPayload {
    const claims = jwt.verify(this.normalizeToken(token), this.getSecretKey(), {
      algorithms: ['HS256'],
    }) as AppJwtPayload;

    if (
      claims.tokenUse !== tokenUse ||
      typeof claims.jti !== 'string' ||
      !claims.jti ||
      typeof claims.exp !== 'number'
    ) {
      throw new Error(`Invalid ${tokenUse} token`);
    }
    return claims;
  }

  private buildToken(
    user: UserEntity,
    tokenUse: AppJwtPayload['tokenUse'],
    expirationMs: number,
  ): string {
    return jwt.sign(
      {
        tokenUse,
        username: user.username,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        preferredCurrency: user.preferredCurrency,
        timeZone: user.timeZone,
        preferredLanguage: user.preferredLanguage,
        ...(tokenUse === 'refresh' && { pwd: this.passwordStamp(user) }),
      },
      this.getSecretKey(),
      {
        algorithm: 'HS256',
        jwtid: user.id,
        subject: user.username,
        expiresIn: Math.floor(expirationMs / 1000),
      },
    ) as string;
  }

  /**
   * Changes when the password changes, so older refresh tokens stop working.
   * Keyed with the server secret: the token payload is readable and must not
   * become an offline check for password guesses.
   */
  passwordStamp(user: UserEntity): string {
    return createHmac('sha256', this.getSecretKey())
      .update(`refresh:${user.id}:${user.passwordHash ?? ''}`)
      .digest('base64url')
      .slice(0, 22);
  }

  private normalizeToken(token: string): string {
    return token.startsWith('Bearer ') ? token.slice(7) : token;
  }

  private getSecretKey(): Buffer {
    const secret = this.configService.get<string>('JWT_SECRET');
    if (!secret) {
      throw new Error('JWT secret is not configured');
    }
    return Buffer.from(secret, 'base64');
  }

  private getExpiration(key: string, fallback: number): number {
    return Number(this.configService.get<string>(key) ?? fallback);
  }
}
