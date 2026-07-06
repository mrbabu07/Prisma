export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly errorDetails: unknown = null,
  ) {
    super(message);
    this.name = "AppError";
  }
}
