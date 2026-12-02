
export class AppError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);

    this.statusCode = statusCode;
    this.name = "AppError";

    Error.captureStackTrace(this, this.constructor);
  }
}
