/// <reference types="node" />
import { existsSync } from 'node:fs';
import { basename, join } from 'node:path';

import { PRIVACY_POLICY_URL } from '@/core/webPages';

const PUBLISHED_FOLDER = join(__dirname, '..', '..', '..', 'docs');

describe('webPages', () => {
  it('links to a privacy policy that docs/ publishes', () => {
    expect(existsSync(join(PUBLISHED_FOLDER, basename(PRIVACY_POLICY_URL)))).toBe(true);
  });
});
