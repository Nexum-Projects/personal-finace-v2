export class InsufficientFundsException extends Error {
  constructor(
    public readonly currentBalanceCents: number,
    public readonly amountCents: number,
    message = 'Insufficient funds',
  ) {
    super(message);
    this.name = 'InsufficientFundsException';
  }
}
