import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '../../auth/jwt.service';
import { UserEntity } from '../../database/entities';
import { AppUnauthorizedException } from '../exceptions/unauthorized.exception';
import { AuthenticatedRequest } from '../interfaces/authenticated-request.interface';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      throw new AppUnauthorizedException('Invalid or missing token');
    }

    try {
      const userId = this.jwtService.extractUserIdFromToken(authHeader);
      const user = await this.usersRepository.findOneBy({ id: userId });

      if (
        !user ||
        !user.isActive ||
        !this.jwtService.isTokenValid(authHeader)
      ) {
        throw new AppUnauthorizedException('Invalid or expired token');
      }

      request.user = {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        preferredCurrency: user.preferredCurrency,
        timeZone: user.timeZone,
        preferredLanguage: user.preferredLanguage,
      };

      return true;
    } catch (error) {
      if (error instanceof AppUnauthorizedException) {
        throw error;
      }
      throw new AppUnauthorizedException(
        `Invalid or expired token: ${(error as Error).message}`,
      );
    }
  }
}
