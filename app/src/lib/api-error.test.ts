import { describe, expect, it } from 'vitest';
import { ApiError, getErrorMessage, parseErrorMessage, toApiError } from './api-error';

describe('parseErrorMessage', () => {
  it.each([400, 404, 409])('reads a bare JSON string for %i', (status) => {
    expect(parseErrorMessage(status, '"User already exists"')).toBe('User already exists');
  });

  it('reads the detail of a ProblemDetails body', () => {
    const body = JSON.stringify({ title: 'Server error', detail: 'An unexpected error has occurred', status: 500 });

    expect(parseErrorMessage(500, body)).toBe('An unexpected error has occurred');
  });

  it('falls back to the title when a ProblemDetails body has no detail', () => {
    expect(parseErrorMessage(502, JSON.stringify({ title: 'Bad Gateway', status: 502 }))).toBe('Bad Gateway');
  });

  it('lists each validation error once', () => {
    const body = JSON.stringify({
      title: 'Validation error',
      detail: 'One or more validation errors has occurred',
      status: 400,
      errors: [
        { propertyName: 'Name', errorMessage: 'Name is required.' },
        { propertyName: 'Allocations[0].Value', errorMessage: 'Value must be positive.' },
        { propertyName: 'Allocations[1].Value', errorMessage: 'Value must be positive.' },
      ],
    });

    expect(parseErrorMessage(400, body)).toBe('Name is required. Value must be positive.');
  });

  it('falls back to the detail when the validation errors are unusable', () => {
    expect(parseErrorMessage(400, JSON.stringify({ detail: 'Invalid', errors: [] }))).toBe('Invalid');
    expect(parseErrorMessage(400, JSON.stringify({ detail: 'Invalid', errors: [{ code: 1 }] }))).toBe('Invalid');
  });

  it('explains an empty 403 body', () => {
    expect(parseErrorMessage(403, '')).toBe('You do not have permission to do this.');
  });

  it('reads a plain text 429 body', () => {
    expect(parseErrorMessage(429, 'Too many requests. Wait a minute.')).toBe('Too many requests. Wait a minute.');
  });

  it.each([
    [502, '<html><body>Bad gateway</body></html>'],
    [418, '<!DOCTYPE html><html></html>'],
    [500, 'System.NullReferenceException: at Program.Main()'],
    [400, 'null'],
    [400, '42'],
    [400, '""'],
    [400, '{}'],
  ])('uses a generic message for %i with body %s', (status, body) => {
    expect(parseErrorMessage(status, body)).toBe('Something went wrong. Please try again.');
  });
});

describe('getErrorMessage', () => {
  it('returns the message of an error', () => {
    expect(getErrorMessage(new ApiError(409, 'Already joined'), 'Failed to join')).toBe('Already joined');
  });

  it('returns the fallback for anything without a message', () => {
    expect(getErrorMessage(new Error(''), 'Failed to join')).toBe('Failed to join');
    expect(getErrorMessage({ detail: 'nope' }, 'Failed to join')).toBe('Failed to join');
  });
});

describe('toApiError', () => {
  it('keeps an ApiError and wraps anything else', () => {
    const error = new ApiError(404, 'Not found');

    expect(toApiError(error)).toBe(error);
    expect(toApiError(new SyntaxError('Unexpected token'))).toMatchObject({
      status: 0,
      message: 'Something went wrong. Please try again.',
    });
  });
});
