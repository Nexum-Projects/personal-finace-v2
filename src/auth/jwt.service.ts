import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import jwt from 'jsonwebtoken';
import { AppJwtPayload } from './interfaces/jwt-payload.interface';
import { UserEntity } from '../database/entities';

@Injectable()
export class JwtService {
  constructor(private readonly configService: ConfigService) {}

  generateToken(user: UserEntity): string {
    return this.buildToken(user, this.getExpiration('JWT_EXPIRATION', 900000));
  }

  generateRefreshToken(user: UserEntity): string {
    return this.buildToken(
      user,
      this.getExpiration('JWT_REFRESH_EXPIRATION', 604800000),
    );
  }

  extractClaims(token: string): AppJwtPayload {
    const normalizedToken = this.normalizeToken(token);
    return jwt.verify(
      normalizedToken,
      this.getSecretKey(),
    ) as unknown as AppJwtPayload;
  }

  isTokenValid(token: string): boolean {
    try {
      this.extractClaims(token);
      return true;
    } catch {
      return false;
    }
  }

  extractUserIdFromToken(token: string): string {
    const claims = this.extractClaims(token);
    if (!claims.jti) {
      throw new Error('Token does not contain user ID');
    }
    return claims.jti;
  }

  private buildToken(user: UserEntity, expirationMs: number): string {
    return jwt.sign(
      {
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
    );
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
