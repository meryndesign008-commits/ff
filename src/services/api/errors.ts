export type ApiErrorCode =
  | 'OFFLINE'
  | 'SERVER'
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'VALIDATION'
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_TAKEN'
  | 'INVALID_OTP'
  | 'OUT_OF_STOCK'
  | 'RESTRICTED'
  | 'COUPON_INVALID'
  | 'TOTAL_CHANGED'
  | 'PAYMENT_FAILED'
  | 'NOT_ALLOWED';

/** Typed error returned by every service call. A real HTTP client maps status codes onto the same codes. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function isOfflineError(error: unknown): boolean {
  return isApiError(error) && error.code === 'OFFLINE';
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (isApiError(error)) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
