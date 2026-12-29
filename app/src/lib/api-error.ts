export const NETWORK_ERROR_STATUS = 0;

const DEFAULT_MESSAGE = 'Something went wrong. Please try again.';

const MESSAGES_BY_STATUS: Record<number, string> = {
  401: 'Your session has expired. Please sign in again.',
  403: 'You do not have permission to do this.',
  404: 'The requested item could not be found.',
  429: 'Too many requests. Please try again later.',
};

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function toMessage(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

function getValidationMessage(errors: unknown): string | undefined {
  if (!Array.isArray(errors)) {
    return undefined;
  }

  const messages = errors
    .map(error => toMessage(isRecord(error) ? error.errorMessage : error))
    .filter(message => message !== undefined);

  return toMessage([...new Set(messages)].join(' '));
}

export function parseErrorMessage(status: number, body: string): string {
  const fallback = MESSAGES_BY_STATUS[status] ?? DEFAULT_MESSAGE;
  const parsed = parseJson(body);

  if (isRecord(parsed)) {
    return getValidationMessage(parsed.errors) ?? toMessage(parsed.detail) ?? toMessage(parsed.title) ?? fallback;
  }

  if (parsed !== undefined) {
    return toMessage(parsed) ?? fallback;
  }

  const isReadableText = status >= 400 && status < 500 && !body.trimStart().startsWith('<');
  return (isReadableText ? toMessage(body) : undefined) ?? fallback;
}

export function isPreconditionFailed(error: unknown): boolean {
  return error instanceof ApiError && error.status === 412;
}

export function toApiError(error: unknown): ApiError {
  return error instanceof ApiError ? error : new ApiError(NETWORK_ERROR_STATUS, DEFAULT_MESSAGE);
}

export function getErrorMessage(error: unknown, fallback: string = DEFAULT_MESSAGE): string {
  return error instanceof Error ? toMessage(error.message) ?? fallback : fallback;
}
