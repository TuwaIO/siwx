import { describe, expect, it } from 'vitest';

import { createSiwxApiHandler, createStatelessDemoSiwxHandler } from './next';
import { MemorySiwxNonceStore, MemorySiwxSessionStore } from './server';

type Policy = Parameters<typeof createSiwxApiHandler>[0]['policy'];

const profiles = [
  [
    'createSiwxApiHandler',
    (policy: Policy) =>
      createSiwxApiHandler({
        sessionStore: new MemorySiwxSessionStore(),
        nonceStore: new MemorySiwxNonceStore(),
        policy,
      }),
  ],
  [
    'createStatelessDemoSiwxHandler',
    (policy: Policy) => createStatelessDemoSiwxHandler({ signingSecret: '0123456789abcdef0123456789abcdef', policy }),
  ],
] as const;

describe.each(profiles)('the domain of the pages that sign in: %s', (name, createHandler) => {
  // A variable of the environment that is not set comes as `undefined` or as an empty text
  it.each([
    ['no policy', undefined],
    ['a policy without it', { requireExpirationTime: true }],
    ['undefined', { expectedDomain: undefined }],
    ['an empty text', { expectedDomain: '' }],
    ['spaces', { expectedDomain: '  ' }],
    ['an empty list', { expectedDomain: [] }],
    ['a list with an empty text', { expectedDomain: ['app.example.com', ''] }],
  ])('is asked for when the handler is created with %s', (_, policy) => {
    expect(() => createHandler(policy as unknown as Policy)).toThrow(`${name} requires \`policy.expectedDomain\``);
  });

  it('may be one or several', () => {
    expect(() => createHandler({ expectedDomain: 'app.example.com' })).not.toThrow();
    expect(() => createHandler({ expectedDomain: ['app.example.com', 'localhost:3000'] })).not.toThrow();
  });
});
