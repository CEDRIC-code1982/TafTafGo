import { parseEnv } from '@/core/env/env';
import { EnvErrorCode } from '@/core/env/types';

const VALID_ENV = {
  supabaseUrl: 'https://abcdefghijklmnop.supabase.co',
  supabasePublishableKey: 'sb_publishable_abc123',
};

describe('parseEnv', () => {
  it('accepts a hosted project with a publishable key', () => {
    expect(parseEnv(VALID_ENV)._unsafeUnwrap()).toEqual(VALID_ENV);
  });

  it('accepts plain http for a local Supabase instance', () => {
    const result = parseEnv({ ...VALID_ENV, supabaseUrl: 'http://127.0.0.1:54321' });

    expect(result.isOk()).toBe(true);
  });

  it('rejects plain http for a remote host', () => {
    const result = parseEnv({ ...VALID_ENV, supabaseUrl: 'http://example.com' });

    expect(result._unsafeUnwrapErr().issues).toEqual([expect.stringContaining('supabaseUrl')]);
  });

  it.each([
    ['a secret key', 'sb_secret_abc123'],
    ['a legacy JWT key', 'eyJhbGciOiJIUzI1NiJ9.e30.sig'],
  ])('rejects %s so that it can never ship in the bundle', (_label, key) => {
    const result = parseEnv({ ...VALID_ENV, supabasePublishableKey: key });

    expect(result._unsafeUnwrapErr().code).toBe(EnvErrorCode.INVALID_ENV);
  });

  it('reports missing values by name without echoing any value', () => {
    const result = parseEnv({ supabasePublishableKey: 'sb_secret_should_not_leak' });

    const issues = result._unsafeUnwrapErr().issues;
    expect(issues).toHaveLength(2);
    expect(issues.join(' ')).not.toContain('should_not_leak');
  });
});
