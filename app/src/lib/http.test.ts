import { afterEach, describe, expect, it, vi } from 'vitest';
import { request } from './http';

describe('request', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('never reads or stores responses in the browser cache, which is shared between users', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json({}));
    vi.stubGlobal('fetch', fetchMock);

    await request('/api/v1/Settlements/1', { headers: { Authorization: 'Bearer token-1' } });

    expect(fetchMock).toHaveBeenCalledWith('https://localhost:5001/api/v1/Settlements/1', {
      headers: { Authorization: 'Bearer token-1' },
      cache: 'no-store',
    });
  });
});
