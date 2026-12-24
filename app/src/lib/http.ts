import { API_BASE_URL } from '~/config';
import { ApiError, NETWORK_ERROR_STATUS, parseErrorMessage } from './api-error';

export async function request(path: string, options: RequestInit = {}): Promise<Response> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, cache: 'no-store' });
  } catch {
    throw new ApiError(NETWORK_ERROR_STATUS, 'Could not reach the server. Please check your connection and try again.');
  }

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new ApiError(response.status, parseErrorMessage(response.status, body));
  }

  return response;
}
