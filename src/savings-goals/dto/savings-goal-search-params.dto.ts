import { IsEnum, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { SavingsGoalStatus } from '../../common/enums/savings-goal-status.enum';

export class SavingsGoalSearchParamsDto {
  @ApiPropertyOptional({ enum: SavingsGoalStatus })
  @IsOptional()
  @IsEnum(SavingsGoalStatus)
  status?: SavingsGoalStatus;
}
