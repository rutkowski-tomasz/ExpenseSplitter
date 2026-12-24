export const DEFAULT_RETURN_TO = '/dashboard';

const RETURN_TO_PARAM = 'returnTo';
const BASE_ORIGIN = 'http://app.invalid';

export function getSafeReturnTo(value: string | null): string {
  if (!value?.startsWith('/')) {
    return DEFAULT_RETURN_TO;
  }

  try {
    const url = new URL(value, BASE_ORIGIN);
    const path = `${url.pathname}${url.search}${url.hash}`;
    return url.origin === BASE_ORIGIN && !path.startsWith('//') ? path : DEFAULT_RETURN_TO;
  } catch {
    return DEFAULT_RETURN_TO;
  }
}

export function readReturnTo(searchParams: URLSearchParams): string {
  return getSafeReturnTo(searchParams.get(RETURN_TO_PARAM));
}

export function withReturnTo(path: string, returnTo: string): string {
  return returnTo === DEFAULT_RETURN_TO
    ? path
    : `${path}?${new URLSearchParams({ [RETURN_TO_PARAM]: returnTo })}`;
}
