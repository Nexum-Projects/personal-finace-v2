export class AppBadRequestException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppBadRequestException';
  }
}
