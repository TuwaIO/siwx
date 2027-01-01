import { describe, expect, it } from 'vitest';

import type { SiwxMessageFields, SiwxVerificationPolicy } from './types';
import { validateMessage, validatePolicy } from './validateMessage';

const now = new Date('2026-08-06T08:00:00.000Z');

const FIELDS: SiwxMessageFields = {
  domain: 'app.example.com',
  address: 'eip155:1:0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B',
  uri: 'https://app.example.com',
  version: '1',
  chainId: 'eip155:1',
  nonce: 'a4f3b2c1d0e5f678',
  issuedAt: '2026-08-06T08:00:00.000Z',
};

const POLICY: SiwxVerificationPolicy = {
  requireExpirationTime: true,
  maxIssuedAtAgeSeconds: 300,
  maxSessionLifetimeSeconds: 1800,
};

/** Dates in the form of ISO 8601 that no calendar or clock has. `Date.parse` takes the last two for the days after. */
const NO_DATES = [
  '2026-13-01T00:00:00Z',
  '2026-02-32T00:00:00Z',
  '2026-08-06T25:00:00Z',
  '2026-08-06T08:00:00+99:00',
  '2026-02-30T08:00:00Z',
  '2026-08-06T24:00:00Z',
];

describe('a date that does not exist', () => {
  it.each(NO_DATES)('is refused in a message: %s', (date) => {
    for (const field of ['issuedAt', 'notBefore', 'expirationTime'] as const) {
      const { valid, errors } = validateMessage({ ...FIELDS, issuedAt: new Date().toISOString(), [field]: date });
      expect(valid).toBe(false);
      expect(errors).toEqual([expect.stringContaining(field)]);
    }
  });

  // The policy may be asked without the format checks, and a rule it cannot apply is a rule that is not kept
  it.each([...NO_DATES, 'tomorrow'])('breaks the rules of the policy that need it: %s', (date) => {
    const month = { ...FIELDS, expirationTime: '2026-09-05T08:00:00.000Z' };
    const errorsFor = (fields: Partial<SiwxMessageFields>, policy: SiwxVerificationPolicy) =>
      validatePolicy({ ...FIELDS, ...fields }, policy, now);

    expect(validatePolicy(month, POLICY, now).join()).toContain('exceeds maximum allowed lifetime');
    expect(errorsFor({ ...month, issuedAt: date }, POLICY).join()).toContain('issuedAt');
    expect(errorsFor({ issuedAt: date }, {}).join()).toContain('issuedAt');
    expect(errorsFor({ notBefore: date }, {}).join()).toContain('notBefore');
    expect(errorsFor({ expirationTime: date }, { requireExpirationTime: true }).join()).toContain('expirationTime');
    expect(errorsFor({ expirationTime: date }, { maxSessionLifetimeSeconds: 1800 }).join()).toContain('expirationTime');
  });

  it('leaves the limits of the rules exact, to the millisecond', () => {
    const issued = now.getTime() + 123;
    const at = (time: number) => new Date(time).toISOString();
    const longest = { ...FIELDS, issuedAt: at(issued), expirationTime: at(issued + 1800_000) };
    const errorsAt = (fields: Partial<SiwxMessageFields>, time: number) =>
      validatePolicy({ ...longest, ...fields }, POLICY, new Date(time));

    // The clocks may differ by a minute, and a message may be five minutes old
    expect(errorsAt({}, issued + 360_000)).toEqual([]);
    expect(errorsAt({}, issued + 360_001)).toHaveLength(1);
    expect(errorsAt({}, issued - 60_000)).toEqual([]);
    expect(errorsAt({}, issued - 60_001)).toHaveLength(1);
    expect(errorsAt({ notBefore: at(issued + 60_000) }, issued)).toEqual([]);
    expect(errorsAt({ notBefore: at(issued + 60_001) }, issued)).toHaveLength(1);
    expect(errorsAt({ expirationTime: at(issued + 1800_001) }, issued)).toHaveLength(1);
  });

  it('is not looked for where no rule needs the date', () => {
    expect(validatePolicy({ ...FIELDS, notBefore: 'tomorrow' }, { enforceNotBefore: false }, now)).toEqual([]);
    expect(validatePolicy({ ...FIELDS, expirationTime: undefined }, { maxSessionLifetimeSeconds: 1800 }, now)).toEqual(
      [],
    );
  });
});
