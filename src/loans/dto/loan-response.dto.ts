import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InterestRatePeriod } from '../../common/enums/interest-rate-period.enum';
import { LoanDirection } from '../../common/enums/loan-direction.enum';
import { LoanInterestModel } from '../../common/enums/loan-interest-model.enum';
import { LoanStatus } from '../../common/enums/loan-status.enum';
import { LoanEntity, LoanPaymentEntity } from '../../database/entities';
import { AccountSummaryDto } from '../../transactions/dto/account-summary.dto';
import { LoanSummary, ScheduleRow } from '../loan-calc';

export class LoanPaymentResponseDto {
  @ApiProperty({ example: '2f7a4bb5-f445-4b46-a687-829f25379f55' })
  id!: string;
  @ApiProperty({ example: 25000 })
  amountCents!: number;
  @ApiProperty({ example: '2026-12-15' })
  paymentDate!: string;
  @ApiProperty({ example: 'Primer abono', nullable: true })
  note!: string | null;
  @ApiProperty({ type: () => AccountSummaryDto, nullable: true })
  account!: AccountSummaryDto | null;
  @ApiProperty({ example: '2026-12-15T12:15:00.000Z' })
  createdAt!: Date;
  @ApiProperty({ example: '2026-12-15T12:15:00.000Z' })
  updatedAt!: Date;

  static fromEntity(payment: LoanPaymentEntity): LoanPaymentResponseDto {
    return {
      id: payment.id,
      amountCents: Number(payment.amountCents),
      paymentDate: payment.paymentDate,
      note: payment.note,
      account: payment.account
        ? AccountSummaryDto.fromEntity(payment.account)
        : null,
      createdAt: payment.createdAt,
      updatedAt: payment.updatedAt,
    };
  }
}

export class LoanScheduleRowDto {
  @ApiProperty({ example: 1 })
  number!: number;
  @ApiProperty({ example: '2026-12-29' })
  dueDate!: string;
  @ApiProperty({ example: 94560 })
  installmentCents!: number;
  @ApiProperty({ example: 20000 })
  interestCents!: number;
  @ApiProperty({ example: 74560 })
  principalCents!: number;
  @ApiProperty({ example: 925440 })
  balanceCents!: number;
}

export class LoanResponseDto {
  @ApiProperty({ example: '2f7a4bb5-f445-4b46-a687-829f25379f55' })
  id!: string;
  @ApiProperty({ example: 'Ana López' })
  personName!: string;
  @ApiProperty({ enum: LoanDirection })
  direction!: LoanDirection;
  @ApiProperty({ example: 1000000 })
  principalCents!: number;
  @ApiProperty({ example: '2026-11-29' })
  loanDate!: string;
  @ApiProperty({ example: null, nullable: true })
  dueDate!: string | null;
  @ApiProperty({ example: null, nullable: true })
  note!: string | null;
  @ApiProperty({ type: () => AccountSummaryDto, nullable: true })
  account!: AccountSummaryDto | null;
  @ApiProperty({ enum: LoanInterestModel })
  interestModel!: LoanInterestModel;
  @ApiProperty({ example: 2, nullable: true })
  interestRatePercent!: number | null;
  @ApiProperty({ enum: InterestRatePeriod, nullable: true })
  interestRatePeriod!: InterestRatePeriod | null;
  @ApiProperty({ example: 12, nullable: true })
  termMonths!: number | null;
  @ApiProperty({ example: 189120 })
  paidCents!: number;
  @ApiProperty({ example: 945600 })
  pendingCents!: number;
  @ApiProperty({ example: 134720 })
  accruedInterestCents!: number;
  @ApiProperty({ example: 94560, nullable: true })
  installmentCents!: number | null;
  @ApiProperty({ example: 1134720, nullable: true })
  totalToPayCents!: number | null;
  @ApiProperty({ enum: LoanStatus })
  status!: LoanStatus;
  @ApiProperty({ example: '2027-01-29', nullable: true })
  nextDueDate!: string | null;
  @ApiProperty({ example: '2026-11-29T12:15:00.000Z' })
  createdAt!: Date;
  @ApiProperty({ example: '2026-11-29T12:15:00.000Z' })
  updatedAt!: Date;
  @ApiPropertyOptional({ type: () => [LoanScheduleRowDto] })
  schedule?: ScheduleRow[];
  @ApiPropertyOptional({ type: () => [LoanPaymentResponseDto] })
  payments?: LoanPaymentResponseDto[];

  static fromEntity(loan: LoanEntity, summary: LoanSummary): LoanResponseDto {
    return {
      id: loan.id,
      personName: loan.personName,
      direction: loan.direction,
      principalCents: Number(loan.principalCents),
      loanDate: loan.loanDate,
      dueDate: loan.dueDate,
      note: loan.note,
      account: loan.account ? AccountSummaryDto.fromEntity(loan.account) : null,
      interestModel: loan.interestModel,
      interestRatePercent:
        loan.interestRatePercent === null
          ? null
          : Number(loan.interestRatePercent),
      interestRatePeriod: loan.interestRatePeriod,
      termMonths: loan.termMonths,
      ...summary,
      createdAt: loan.createdAt,
      updatedAt: loan.updatedAt,
    };
  }
}
