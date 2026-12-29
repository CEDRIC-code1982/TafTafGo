/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { PRIVACY_POLICY_URL, SUPPORT_EMAIL, TERMS_URL } from '@/core/webPages';

const PUBLISHED_FOLDER = join(__dirname, '..', '..', '..', 'docs');

const toPublishedFile = (url: string): string => join(PUBLISHED_FOLDER, basename(url));

describe('webPages', () => {
  it.each([PRIVACY_POLICY_URL, TERMS_URL])('links to %s, that docs/ publishes', (url) => {
    expect(existsSync(toPublishedFile(url))).toBe(true);
  });

  it.each([PRIVACY_POLICY_URL, TERMS_URL])('writes to the address given by %s', (url) => {
    expect(readFileSync(toPublishedFile(url), 'utf8')).toContain(`mailto:${SUPPORT_EMAIL}`);
  });
});
