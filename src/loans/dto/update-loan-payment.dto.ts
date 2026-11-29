import { PartialType } from '@nestjs/swagger';
import { CreateLoanPaymentDto } from './create-loan-payment.dto';

export class UpdateLoanPaymentDto extends PartialType(CreateLoanPaymentDto) {}
