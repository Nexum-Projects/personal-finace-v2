import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { BaseSearchParamsDto } from '../../common/dto/base-search-params.dto';
import { LoanDirection } from '../../common/enums/loan-direction.enum';
import { LoanStatus } from '../../common/enums/loan-status.enum';

export class LoanSearchParamsDto extends BaseSearchParamsDto {
  @ApiPropertyOptional({ example: 'ana' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: 'loanDate' })
  @IsOptional()
  @IsString()
  orderBy?: string;

  @ApiPropertyOptional({ enum: LoanDirection })
  @IsOptional()
  @IsEnum(LoanDirection)
  direction?: LoanDirection;

  @ApiPropertyOptional({ enum: LoanStatus })
  @IsOptional()
  @IsEnum(LoanStatus)
  status?: LoanStatus;
}
