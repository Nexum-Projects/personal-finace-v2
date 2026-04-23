export class AppUnauthorizedException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppUnauthorizedException';
  }
}
