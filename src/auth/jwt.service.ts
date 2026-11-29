import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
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
    const claims = jwt.verify(this.normalizeToken(token), this.getSecretKey(), {
      algorithms: ['HS256'],
    }) as AppJwtPayload;

    if (
      claims.tokenUse !== 'access' ||
      typeof claims.jti !== 'string' ||
      !claims.jti ||
      typeof claims.exp !== 'number'
    ) {
      throw new Error('Invalid access token');
    }
    return claims.jti;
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
