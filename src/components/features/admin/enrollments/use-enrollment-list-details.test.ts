import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { datSourceName, retryRateLimited } from './use-enrollment-list-details';

describe('enrollment list details', () => {
  it('retries only rate-limited calls, with a cap', () => {
    const limited = new ApiError({ status: 429, code: 'TOO_MANY_REQUESTS', message: '' });
    expect(retryRateLimited(0, limited)).toBe(true);
    expect(retryRateLimited(6, limited)).toBe(false);
    expect(retryRateLimited(0, new ApiError({ status: 403, code: 'FORBIDDEN', message: '' }))).toBe(false);
  });

  it('reads the DAT source name', () => {
    expect(datSourceName({ progress: { dat_schedule: { source_name: 'A' } } } as never)).toBe('A');
    expect(datSourceName({ progress: {} })).toBeUndefined();
    expect(datSourceName({})).toBeUndefined();
  });
});
