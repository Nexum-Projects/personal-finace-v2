import { ApiProperty } from '@nestjs/swagger';
import { SavingsGoalStatus } from '../../common/enums/savings-goal-status.enum';
import { SavingsGoalEntity } from '../../database/entities';
import { AccountSummaryDto } from '../../transactions/dto/account-summary.dto';
import { GoalProgress } from '../savings-goal-calc';

export class SavingsGoalResponseDto {
  @ApiProperty({ example: '2f7a4bb5-f445-4b46-a687-829f25379f55' })
  id!: string;
  @ApiProperty({ example: 'Carro' })
  name!: string;
  @ApiProperty({ example: 5000000 })
  targetAmountCents!: number;
  @ApiProperty({ example: '2028-01-31', nullable: true })
  targetDate!: string | null;
  @ApiProperty({ example: 1 })
  priority!: number;
  @ApiProperty({ enum: SavingsGoalStatus })
  status!: SavingsGoalStatus;
  @ApiProperty({ example: null, nullable: true })
  cancelledAt!: Date | null;
  @ApiProperty({ type: () => [AccountSummaryDto] })
  accounts!: AccountSummaryDto[];
  @ApiProperty({ example: 1200000 })
  allocatedCents!: number;
  @ApiProperty({ example: 24 })
  progressPercent!: number;
  @ApiProperty({ example: false })
  reachable!: boolean;
  @ApiProperty({
    example: 250000,
    description: 'Neto mensual promedio de los últimos 6 meses cerrados.',
  })
  monthlyRateCents!: number;
  @ApiProperty({ example: 16, nullable: true })
  projectedMonths!: number | null;
  @ApiProperty({ example: '2028-03', nullable: true })
  projectedDate!: string | null;
  @ApiProperty({
    example: -2,
    nullable: true,
    description: 'Meses de adelanto (+) o retraso (−) respecto a targetDate.',
  })
  monthsAheadOrBehind!: number | null;
  @ApiProperty({ example: '2026-11-29T12:15:00.000Z' })
  createdAt!: Date;
  @ApiProperty({ example: '2026-11-29T12:15:00.000Z' })
  updatedAt!: Date;

  static fromEntity(
    goal: SavingsGoalEntity,
    progress: GoalProgress,
    monthlyRateCents: number,
  ): SavingsGoalResponseDto {
    return {
      id: goal.id,
      name: goal.name,
      targetAmountCents: Number(goal.targetAmountCents),
      targetDate: goal.targetDate,
      priority: goal.priority,
      status: goal.status,
      cancelledAt: goal.cancelledAt,
      accounts: goal.accounts.map((a) => AccountSummaryDto.fromEntity(a)),
      ...progress,
      monthlyRateCents,
      createdAt: goal.createdAt,
      updatedAt: goal.updatedAt,
    };
  }
}
