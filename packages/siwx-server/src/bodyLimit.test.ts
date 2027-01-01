import { describe, expect, it, vi } from 'vitest';

import { createSiwxApiHandler, createStatelessDemoSiwxHandler } from './next';
import { MemorySiwxNonceStore, MemorySiwxSessionStore } from './server';

const KB = 1024;
const policy = { expectedDomain: 'app.example.com' };

const profiles = [
  [
    'createSiwxApiHandler',
    64 * KB,
    createSiwxApiHandler({
      sessionStore: new MemorySiwxSessionStore(),
      nonceStore: new MemorySiwxNonceStore(),
      policy,
    }),
  ],
  [
    'createStatelessDemoSiwxHandler',
    8 * KB,
    createStatelessDemoSiwxHandler({
      signingSecret: '0123456789abcdef0123456789abcdef',
      policy,
      demoLimits: { maxBodyBytes: 8 * KB },
    }),
  ],
] as const;

/** A body sent in pieces of 1 KB, without a Content-Length, that counts how many of them were asked for. */
const bodyOf = (pieces: number) => {
  const sent = { pieces: 0 };
  const stream = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (sent.pieces === pieces) return controller.close();
        sent.pieces += 1;
        controller.enqueue(new Uint8Array(KB).fill(0x20));
      },
    },
    { highWaterMark: 0 },
  );
  return { sent, stream };
};

const verifyRequest = (body: BodyInit, headers: HeadersInit = {}) =>
  // `duplex` is required by the standard for a streamed body and missing in the types of the DOM
  new Request('http://localhost/api/siwx/verify', { method: 'POST', headers, body, duplex: 'half' } as RequestInit);

describe.each(profiles)('the size limit of the body: %s', (_name, limit, handler) => {
  it('reads no further than the limit', async () => {
    const { sent, stream } = bodyOf(100 * 1000);

    expect((await handler.POST(verifyRequest(stream))).status).toBe(413);
    expect(sent.pieces).toBe(limit / KB + 1);
  });

  it('reads nothing of a body that names a larger length', async () => {
    const { sent, stream } = bodyOf(100 * 1000);

    expect((await handler.POST(verifyRequest(stream, { 'content-length': String(limit + 1) }))).status).toBe(413);
    expect(sent.pieces).toBe(0);
  });

  // Some servers push the pieces of a body as they come. Were the body cancelled, the next piece would throw there
  it('leaves the rest of the body to a server that pushes it', async () => {
    let push = () => {};
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        push = () => controller.enqueue(new Uint8Array(limit + 1));
      },
    });
    const answer = handler.POST(verifyRequest(stream));
    push();

    expect((await answer).status).toBe(413);
    expect(push).not.toThrow();
  });

  it('reads a body of exactly the limit', async () => {
    const { sent, stream } = bodyOf(limit / KB);

    // Spaces alone are no JSON
    expect((await handler.POST(verifyRequest(stream))).status).toBe(400);
    expect(sent.pieces).toBe(limit / KB);
  });

  it('puts a character together that came in two pieces', async () => {
    const bytes = new TextEncoder().encode(JSON.stringify({ message: 'no sign-in message: €', signature: '0x' }));
    const middle = bytes.indexOf(0xe2) + 1; // the first of the three bytes of the euro sign
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, middle));
        controller.enqueue(bytes.slice(middle));
        controller.close();
      },
    });
    const parse = vi.spyOn(JSON, 'parse');

    expect((await handler.POST(verifyRequest(stream))).status).toBe(401);
    expect(parse).toHaveBeenCalledWith(expect.stringContaining('€'));
    parse.mockRestore();
  });

  it('answers 400 for no body at all', async () => {
    const empty = new Request('http://localhost/api/siwx/verify', { method: 'POST' });
    expect((await handler.POST(empty)).status).toBe(400);
  });
});
