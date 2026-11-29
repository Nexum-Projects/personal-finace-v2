import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateLoanDto } from './create-loan.dto';

/** `direction` no se edita: invertiría el signo de los abonos ya aplicados. */
export class UpdateLoanDto extends PartialType(
  OmitType(CreateLoanDto, ['direction'] as const),
) {}
