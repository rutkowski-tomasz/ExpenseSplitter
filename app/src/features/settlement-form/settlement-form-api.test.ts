import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSettlement } from '~/features/settlement-details/settlement-details-api';
import { isPreconditionFailed } from '~/lib/api-error';
import { updateSettlement } from './settlement-form-api';

const fetchMock = vi.fn<typeof fetch>();
const body = { name: 'Trip', participants: [{ id: 'p1', nickname: 'Ann' }] };

const getSentHeaders = () => new Headers(fetchMock.mock.lastCall?.[1]?.headers);

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('settlement versions', () => {
  it('sends the version that was loaded with the update', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ id: 's1' }, { headers: { ETag: 'version-1' } }));
    fetchMock.mockResolvedValueOnce(new Response());

    const { etag } = await getSettlement('s1');
    await updateSettlement({ settlementId: 's1', etag, body });

    expect(getSentHeaders().get('If-Match')).toBe('version-1');
  });

  it('updates without a version when the server did not send one', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ id: 's1' }));
    fetchMock.mockResolvedValueOnce(new Response());

    const { etag } = await getSettlement('s1');
    await updateSettlement({ settlementId: 's1', etag, body });

    expect(getSentHeaders().has('If-Match')).toBe(false);
  });

  it.each([[412, true], [409, false], [500, false]])('recognises an outdated version for %i as %s', async (status, expected) => {
    fetchMock.mockResolvedValue(new Response(null, { status }));

    const error = await updateSettlement({ settlementId: 's1', etag: 'version-1', body }).catch(e => e);

    expect(isPreconditionFailed(error)).toBe(expected);
  });
});
