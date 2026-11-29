import { ApiProperty } from '@nestjs/swagger';

/** Tarjeta de crédito con sus cálculos. La deuda es el saldo negativo; nada de esto se guarda. */
export class CreditCardSummaryDto {
  @ApiProperty({ example: '53cf9c0b-42a4-482d-88f4-348a5874ea9c' })
  accountId!: string;
  @ApiProperty({ example: 'Visa Oro' })
  name!: string;
  @ApiProperty({ example: -265000 })
  balanceCents!: number;
  @ApiProperty({ example: 265000 })
  debtCents!: number;
  @ApiProperty({ example: 1200000, nullable: true, type: Number })
  creditLimitCents!: number | null;
  @ApiProperty({ example: 935000, nullable: true, type: Number })
  availableCents!: number | null;
  @ApiProperty({ example: 22.08, nullable: true, type: Number })
  usagePercent!: number | null;
  @ApiProperty({ example: 25, nullable: true, type: Number })
  statementDay!: number | null;
  @ApiProperty({ example: 1, nullable: true, type: Number })
  paymentDueDay!: number | null;
  @ApiProperty({ example: '2026-11-25', nullable: true, type: String })
  lastStatementDate!: string | null;
  @ApiProperty({ example: 124000, nullable: true, type: Number })
  spentSinceStatementCents!: number | null;
  @ApiProperty({
    example: 141000,
    nullable: true,
    type: Number,
    description: 'Deuda al último corte.',
  })
  statementBalanceCents!: number | null;
  @ApiProperty({
    example: 141000,
    nullable: true,
    type: Number,
    description: 'Deuda al corte menos los pagos hechos después del corte.',
  })
  paymentDueCents!: number | null;
  @ApiProperty({ example: '2026-12-01', nullable: true, type: String })
  nextPaymentDate!: string | null;
  @ApiProperty({ example: 2, nullable: true, type: Number })
  daysUntilPayment!: number | null;
}
