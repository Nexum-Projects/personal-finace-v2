export class AppNotFoundException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppNotFoundException';
  }
}
