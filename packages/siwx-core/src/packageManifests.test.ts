import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const packages = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const manifests = readdirSync(packages).map(
  (name) =>
    JSON.parse(readFileSync(path.join(packages, name, 'package.json'), 'utf8')) as {
      name: string;
      exports: Record<string, unknown>;
    },
);

// With `exports`, Node.js and the bundlers open only the paths it lists: tools that read the manifest of a package
// (`require('@tuwaio/siwx-core/package.json')`) need it listed too
describe('the manifest of a package', () => {
  it.each(manifests)('is open to the tools that read it: $name', ({ exports }) => {
    expect(exports['./package.json']).toBe('./package.json');
  });
});
