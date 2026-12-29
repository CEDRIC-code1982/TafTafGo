/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { DEMO_FOLDER, readDemoFile } from '../../utils/companyDemo';
import { SUPPORT_EMAIL } from '@/core/webPages';

const FILES = readdirSync(DEMO_FOLDER);
const SCRIPTS = FILES.filter((name) => name.endsWith('.js'));

/** Addresses that are identifiers, never requested. */
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

const FORBIDDEN_TEXTS = [
  /anonym/i,
  /équipage/i,
  /ajouter un domaine/i,
  /par semaine/i,
  /export/i,
  /forfait/i,
  /€|\beuros?\b/i,
  /\b(prix|tarif|abonnement|acheter|vente)\b/i,
];

describe('files of the company space demo', () => {
  it('holds only the expected files', () => {
    expect([...FILES].sort()).toEqual([
      'app.js',
      'colours.js',
      'data.js',
      'icon.svg',
      'index.html',
      'logic.js',
      'qr-exemple.svg',
      'style.css',
      'views.js',
    ]);
  });

  it('keeps search engines away', () => {
    expect(readDemoFile('index.html')).toContain('<meta name="robots" content="noindex" />');
  });

  it('loads its scripts as classic deferred scripts, in the order they need', () => {
    const tags = [...readDemoFile('index.html').matchAll(/<script\b([^>]*)>/g)].map(
      ([, attributes = '']) => attributes.trim(),
    );

    expect(tags).toEqual([
      'src="data.js" defer',
      'src="colours.js" defer',
      'src="logic.js" defer',
      'src="views.js" defer',
      'src="app.js" defer',
    ]);
  });

  it('refers only to its own files, so that copying the folder moves the demo', () => {
    const references = [
      ...readDemoFile('index.html').matchAll(/(?:src|href)="([^"]+)"/g),
      ...readDemoFile('views.js').matchAll(/(?:src|href): '([^']+)'/g),
    ].map(([, reference = '']) => reference);
    const files = references.filter((r) => !r.startsWith('#') && !r.startsWith('mailto:'));

    expect(files).toEqual(expect.arrayContaining(['style.css', 'app.js', 'qr-exemple.svg']));
    for (const file of files) {
      expect({ file, isLocal: FILES.includes(file) }).toEqual({ file, isLocal: true });
    }
  });

  it.each(FILES)('makes no external request from %s', (name) => {
    const urls = [...readDemoFile(name).matchAll(/(?:https?:)?\/\/[\w-]+(?:\.[\w-]+)+[^\s'"]*/g)]
      .map(([url]) => url)
      .filter((url) => url !== SVG_NAMESPACE);

    for (const url of urls) {
      expect(url).toMatch(/^https:\/\/taftafgo\.example\//);
    }
    expect(readDemoFile(name)).not.toMatch(
      /@import|url\(|\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bimport\(/,
    );
  });

  it.each(FILES)('writes no forbidden text in %s', (name) => {
    for (const forbiddenText of FORBIDDEN_TEXTS) {
      expect(readDemoFile(name)).not.toMatch(forbiddenText);
    }
  });

  it.each(SCRIPTS)('follows the project conventions in %s', (name) => {
    expect(readDemoFile(name)).not.toMatch(
      /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\bconsole\b|\bvar\b|\.forEach\(|localStorage|document\.cookie/,
    );
  });

  it('gives a single real address, the one of the app', () => {
    const addresses = FILES.flatMap((name) => [
      ...readDemoFile(name).matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g),
    ]).map(([address]) => address);

    expect(new Set(addresses)).toEqual(new Set([SUPPORT_EMAIL]));
  });

  it('is linked from the home page of the public pages', () => {
    const homeFolder = join(DEMO_FOLDER, '..');

    expect(readFileSync(join(homeFolder, 'index.html'), 'utf8')).toContain(
      'href="entreprise/index.html"',
    );
    expect(existsSync(join(homeFolder, 'entreprise', 'index.html'))).toBe(true);
  });
});
