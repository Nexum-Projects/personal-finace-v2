import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtService } from '../auth/jwt.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import {
  AccountEntity,
  LoanEntity,
  LoanPaymentEntity,
  UserEntity,
} from '../database/entities';
import { LoansController } from './loans.controller';
import { LoansService } from './loans.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LoanEntity,
      LoanPaymentEntity,
      AccountEntity,
      UserEntity,
    ]),
  ],
  controllers: [LoansController],
  providers: [LoansService, JwtService, JwtAuthGuard],
})
export class LoansModule {}
