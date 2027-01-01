import { afterEach, describe, expect, it, vi } from 'vitest';

import { MemorySiwxNonceStore, MemorySiwxSessionStore } from './server';

describe('the stores in memory', () => {
  afterEach(() => vi.unstubAllEnvs());

  // Most people meet this error in the terminal of `next build`: the name of a class alone told them neither why the
  // build stopped nor what to do
  it.each([
    ['MemorySiwxSessionStore', MemorySiwxSessionStore, 'sessions'],
    ['MemorySiwxNonceStore', MemorySiwxNonceStore, 'nonces'],
  ])('%s says in production why it stops and what to use', (name, Store, kept) => {
    vi.stubEnv('NODE_ENV', 'production');

    const message = (() => {
      try {
        new Store();
      } catch (error) {
        return (error as Error).message;
      }
    })();

    expect(message).toContain(`${name} must not be used in production`);
    expect(message).toContain(`it keeps ${kept} in the memory of one process`);
    expect(message).toContain('`next build`, stops here too');
    expect(message).toContain('Use a store in Redis or in your database');
    expect(message).toContain('https://siwx.docs.tuwa.io/packages/siwx-server');
    expect(() => new Store({ allowInProduction: true })).not.toThrow();
  });

  it('run in development', () => {
    vi.stubEnv('NODE_ENV', 'development');
    expect(() => [new MemorySiwxSessionStore(), new MemorySiwxNonceStore()]).not.toThrow();
  });
});
