/**
 * Path classification shared by every harness component.
 *
 * Three families of paths matter:
 * - protected paths: the harness itself and the files that define the sensors;
 *   the agent never writes them, in any mode;
 * - secret paths: credentials and environment files; the agent never reads them;
 * - writable locations outside the repository: only the agent's own scratch
 *   and memory directories.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const HOME = os.homedir();

/** `base` followed by each of `extensions`. */
const withExtensions = (base, extensions) => extensions.map((extension) => `${base}${extension}`);

const JS_EXTENSIONS = ['.js', '.cjs', '.mjs', '.ts', '.cts', '.mts'];
const RC_EXTENSIONS = ['', '.json', '.json5', '.yaml', '.yml', '.toml', ...JS_EXTENSIONS];

/**
 * Repository-relative paths (directories end with `/`) the agent may never
 * write. Every name a sensor loads its configuration from is listed, not only
 * the one the repository uses today: commitlint, prettier and eslint pick the
 * first file they find, so a new `.commitlintrc.json` would silently replace
 * `commitlint.config.js`.
 */
export const PROTECTED_PATHS = [
  '.claude/',
  '.config/',
  '.git/',
  '.github/',
  '.husky/',
  'harness/',
  '.vscode/',
  '.dependency-cruiser.cjs',
  '.editorconfig',
  '.gitattributes',
  '.gitignore',
  '.gitleaks.toml',
  '.gitleaksignore',
  '.mcp.json',
  '.nvmrc',
  '.prettierignore',
  ...withExtensions('.prettierrc', RC_EXTENSIONS),
  '.npmrc',
  '.yarnrc',
  '.yarnrc.yml',
  'CLAUDE.md',
  'CLAUDE.local.md',
  ...withExtensions('.commitlintrc', RC_EXTENSIONS),
  ...withExtensions('commitlint.config', JS_EXTENSIONS),
  ...withExtensions('eslint.config', JS_EXTENSIONS),
  ...withExtensions('jest.config', [...JS_EXTENSIONS, '.json']),
  'package-lock.json',
  'package.json',
  'package.json5',
  'package.yaml',
  'package.yml',
  ...withExtensions('prettier.config', JS_EXTENSIONS),
  'tsconfig.json',
];

/**
 * File and directory names protected at any depth of the repository (matched
 * on folded names): these tools look for their configuration next to each
 * file they handle, so `src/.prettierrc.json` or a `prettier` key in
 * `src/package.json` overrides the protected root configuration for `src/`,
 * and Claude Code loads a nested `CLAUDE.md` as instructions.
 */
const PROTECTED_NAME_PATTERNS = [
  /^\.claude$/,
  /^\.git$/,
  /^\.mcp\.json$/,
  /^claude(\.local)?\.md$/,
  /^\.prettierrc(\..*)?$/,
  /^prettier\.config\..*$/,
  /^\.commitlintrc(\..*)?$/,
  /^commitlint\.config\..*$/,
  /^\.eslintrc(\..*)?$/,
  /^eslint\.config\..*$/,
  /^package\.(json|json5|yaml|yml)$/,
  /^\.npmrc$/,
  /^\.yarnrc(\.yml)?$/,
  // Prettier reads `.editorconfig` next to each file; `.gitattributes` sets filters and
  // diff drivers that run commands; a workspace file carries editor tasks and settings.
  /^\.editorconfig$/,
  /^\.gitattributes$/,
  /\.code-workspace$/,
];

/**
 * Repository-relative paths the agent's own commands may not write, without
 * being denied to the sandbox (npm itself must keep installing packages):
 * the hooks run binaries from `node_modules/.bin` placed first in the PATH.
 */
const TOOLCHAIN_PATHS = ['node_modules/'];

/** Directories under $HOME that hold credentials. */
export const SECRET_HOME_DIRS = [
  '.ssh',
  '.aws',
  '.gnupg',
  '.expo',
  '.docker',
  '.kube',
  '.config/gh',
  '.config/glab-cli',
  '.config/taftafgo',
  '.config/gcloud',
  '.config/configstore',
  '.config/hub',
  '.supabase',
  '.android',
  '.azure',
  '.password-store',
  '.config/anthropic',
  'Library/Keychains',
  'Library/Cookies',
  // Where macOS builds of the CLIs and apps keep their tokens and sessions.
  'Library/Application Support/glab-cli',
  'Library/Application Support/gh',
  'Library/Application Support/Claude',
  'Library/Application Support/Code',
  'Library/Application Support/Google/Chrome',
  'Library/Application Support/Firefox',
  'Library/Application Support/BraveSoftware',
  'Library/Application Support/Microsoft Edge',
  // Tokens of other CLIs and device tools installed on the workstation.
  '.config/twg',
  '.copilot',
  'Library/Application Support/GitKrakenCLI',
  '.pymobiledevice3',
  '.config/iphone-mcp',
];

/**
 * Paths relative to $HOME that hold credentials, shell history or tokens,
 * matched as prefixes so that backups (`.npmrc.bak-1`, `.zsh_history.old`)
 * stay secret. Kept apart from SECRET_HOME_DIRS because git and the shell
 * must still read some of them inside the sandbox (`.gitconfig`, `.zshrc`).
 */
export const SECRET_HOME_PREFIXES = [
  '.netrc',
  '.npmrc',
  '.yarnrc',
  '.git-credentials',
  '.gitconfig',
  '.config/git/credentials',
  '.gitlab',
  '.pgpass',
  '.zsh_history',
  '.zsh_sessions',
  '.zshrc',
  '.zprofile',
  '.zshenv',
  '.zlogin',
  '.bash_history',
  '.bash_sessions',
  '.bashrc',
  '.bash_profile',
  '.profile',
  '.python_history',
  '.node_repl_history',
  '.psql_history',
  '.mysql_history',
  '.sqlite_history',
  '.lesshst',
  '.viminfo',
  '.claude.json',
  '.emulator_console_auth_token',
  '.gradle/gradle.properties',
  '.vault-token',
  '.boto',
  '.s3cfg',
];

/** File names that are secret wherever they are. */
const SECRET_FILE_NAMES = [
  '.credentials.json',
  'credentials.json',
  'google-services.json',
  'GoogleService-Info.plist',
  'harness.key',
  'id_rsa',
  'id_ed25519',
  'id_ecdsa',
  'id_dsa',
  'pooler-url',
];

const SECRET_EXTENSIONS = [
  '.p8',
  '.p12',
  '.pfx',
  '.pem',
  '.jks',
  '.keystore',
  '.mobileprovision',
  '.key',
];

/** Names probed against glob patterns: a glob that could match one of them is treated as secret. */
const SECRET_SAMPLE_NAMES = [
  '.env',
  '.env.local',
  '.env.production',
  '.envrc',
  ...SECRET_FILE_NAMES,
  'a.p8',
  'a.p12',
  'a.pem',
  'a.jks',
  'a.keystore',
  'a.key',
];

const GLOB_CHARS = /[*?[]/;

/** Expands a leading `~` the way the shell does. */
export const expandHome = (value) => {
  if (value === '~') {
    return HOME;
  }
  if (value.startsWith('~/')) {
    return path.join(HOME, value.slice(2));
  }

  return value;
};

/**
 * macOS aliases of the same files: the `/System/Volumes/Data` firmlink
 * exposes the data volume (`/System/Volumes/Data/Users/x` is `/Users/x`),
 * `/tmp`, `/var`, `/etc` are links into `/private`, and the kernel strips the
 * `/.nofollow` and `/.resolve/<flags>` prefixes before the lookup
 * (`/.nofollow/Users/x` opens `/Users/x`). Paths are compared in their short
 * form. `/.vol/<device>/<inode>` cannot be mapped back to a path: see
 * `isKernelNamespace`.
 */
const ALIAS_PREFIXES = [
  [/^\/system\/volumes\/data(?=\/|$)/i, ''],
  [/^\/\.nofollow(?=\/|$)/i, ''],
  [/^\/\.resolve\/[^/]*(?=\/|$)/i, ''],
  [/^\/private\/tmp(?=\/|$)/i, '/tmp'],
  [/^\/private\/var(?=\/|$)/i, '/var'],
  [/^\/private\/etc(?=\/|$)/i, '/etc'],
];

/** Rewrites an absolute path to its canonical alias (prefixes compared case-insensitively). */
export const normalizeAlias = (absolutePath) => {
  let result = absolutePath;
  let isChanged = true;
  while (isChanged) {
    isChanged = false;
    for (const [prefix, replacement] of ALIAS_PREFIXES) {
      const match = prefix.exec(result);
      if (match !== null) {
        const rest = replacement + result.slice(match[0].length);
        result = rest === '' ? '/' : rest;
        isChanged = true;
      }
    }
  }

  return result;
};

/**
 * A path under a dot entry of the root (`/.vol`, `/.file`, an unknown kernel
 * prefix): such entries are kernel namespaces that reach any file by device
 * and inode number, so nothing tells what they designate.
 */
const isKernelNamespace = (absolutePath) => /^\/+\./.test(absolutePath);

/**
 * Folds a path the way a case-insensitive APFS volume compares names, or
 * more: compatibility normalization (`ﬅ` is `st`) and full case folding
 * (`ſ` is `s`, `ß` is `ss`, the Kelvin sign is `k`). Used only to decide that
 * a path is protected or secret, where folding too much can only refuse
 * more; never to decide that a path is inside an allowed location.
 */
export const foldName = (value) =>
  value.normalize('NFKC').toLowerCase().toUpperCase().toLowerCase().normalize('NFKC');

export const resolvePath = (value, cwd) => normalizeAlias(path.resolve(cwd, expandHome(value)));

export const isInside = (child, parent) => {
  const relative = path.relative(normalizeAlias(parent), normalizeAlias(child));

  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
};

/**
 * Index of the `]` that closes the bracket expression opened at `start`, or
 * -1 when it is not closed. Handles a leading `!` or `^`, a leading `]` and
 * the POSIX classes `[:alpha:]`, `[=a=]` and `[.a.]`, whose own `]` does not
 * close the expression.
 */
export const findBracketEnd = (pattern, start) => {
  let i = start + 1;
  if (pattern[i] === '!' || pattern[i] === '^') {
    i += 1;
  }
  if (pattern[i] === ']') {
    i += 1;
  }
  while (i < pattern.length) {
    const kind = pattern[i + 1] ?? '';
    if (pattern[i] === '[' && kind !== '' && ':=.'.includes(kind)) {
      const close = pattern.indexOf(`${kind}]`, i + 2);
      if (close === -1) {
        return -1;
      }
      i = close + 2;
      continue;
    }
    if (pattern[i] === ']') {
      return i;
    }
    i += 1;
  }

  return -1;
};

const REGEXP_SPECIALS = /[.+^${}()|\\[\]]/g;

/**
 * Over-approximating glob matcher: a bracket expression matches any single
 * character, so the result can only say "may match" more often than bash.
 */
const globToRegExp = (glob) => {
  let source = '';
  let i = 0;
  while (i < glob.length) {
    const c = glob[i];
    const bracketEnd = c === '[' ? findBracketEnd(glob, i) : -1;
    if (c === '*') {
      source += '.*';
    } else if (c === '?') {
      source += '.';
    } else if (bracketEnd !== -1) {
      source += '.';
      i = bracketEnd;
    } else {
      source += c.replace(REGEXP_SPECIALS, (special) => `\\${special}`);
    }
    i += 1;
  }

  return new RegExp(`^${source}$`, 'i');
};

export const isSecretName = (rawName) => {
  // Only the plain spelling is the committed sample: `.env.ｅxample` is
  // another file whose name starts with `.env.`.
  if (rawName.toLowerCase() === '.env.example') {
    return false;
  }
  // macOS file systems are case-insensitive by default: `.ENV` opens `.env`.
  const name = foldName(rawName);
  if (name === '.env' || name.startsWith('.env.') || name.startsWith('.envrc')) {
    return true;
  }
  if (SECRET_FILE_NAMES.some((secret) => foldName(secret) === name)) {
    return true;
  }

  return SECRET_EXTENSIONS.some((ext) => name.endsWith(ext));
};

/** True when a literal absolute path designates a secret (compared on folded names). */
export const isSecretPath = (rawPath) => {
  const literalPath = normalizeAlias(path.resolve(rawPath));
  if (isKernelNamespace(literalPath)) {
    return true;
  }
  const absolutePath = foldName(literalPath);
  const home = foldName(HOME);
  for (const dir of SECRET_HOME_DIRS) {
    if (isInside(absolutePath, path.join(home, foldName(dir)))) {
      return true;
    }
  }
  const fromHome = path.relative(home, absolutePath);
  if (
    !fromHome.startsWith('..') &&
    SECRET_HOME_PREFIXES.some((prefix) => fromHome.startsWith(foldName(prefix)))
  ) {
    return true;
  }

  return literalPath.split(path.sep).some((segment) => isSecretName(segment));
};

/**
 * True when `patternSegments` (with `**` matching any number of segments)
 * can match `targetSegments` or one of its descendants.
 */
const canReach = (patternSegments, targetSegments) => {
  if (targetSegments.length === 0) {
    return true;
  }
  if (patternSegments.length === 0) {
    return false;
  }
  const [head, ...rest] = patternSegments;
  // zsh expands `**/` recursively, and `***/` too while following links.
  if (head.includes('**')) {
    return canReach(rest, targetSegments) || canReach(patternSegments, targetSegments.slice(1));
  }
  if (!globToRegExp(head).test(targetSegments[0])) {
    return false;
  }

  return canReach(rest, targetSegments.slice(1));
};

const splitSegments = (absolutePath) => absolutePath.split(path.sep).filter((s) => s !== '');

/**
 * True when a glob segment right below $HOME may match a dot file there:
 * the secret prefixes (`.npmrc.bak-1`) cannot be enumerated, so any such
 * segment that starts with a dot or a wildcard is treated as secret.
 */
const mayMatchHomeDotFile = (patternSegments) => {
  const homeSegments = splitSegments(foldName(HOME));
  if (patternSegments.length <= homeSegments.length) {
    return false;
  }
  for (const [index, homeSegment] of homeSegments.entries()) {
    const segment = patternSegments[index] ?? '';
    if (segment.includes('**') || !globToRegExp(segment).test(homeSegment)) {
      return false;
    }
  }
  const child = patternSegments[homeSegments.length] ?? '';

  return GLOB_CHARS.test(child) && /^[.*?[]/.test(child);
};

/** True when the glob `segment` may match `name`; `isDotMatched` lets a wildcard match a leading dot. */
const mayMatchName = (segment, name, isDotMatched) =>
  (isDotMatched || segment.startsWith('.') || !name.startsWith('.')) &&
  globToRegExp(segment).test(name);

/**
 * Like `isSecretPath`, for a pattern that may hold glob characters (the
 * Read, Glob and Grep tools): true when the pattern could designate a secret.
 * By default a wildcard does not match a leading dot, as in the shell;
 * `isDotMatched` follows ripgrep's globs instead, where `*env` matches `.env`.
 */
export const mayMatchSecret = (rawPattern, { isDotMatched = false } = {}) => {
  const literalPattern = normalizeAlias(rawPattern);
  if (!GLOB_CHARS.test(literalPattern)) {
    return isSecretPath(literalPattern);
  }
  const absolutePattern = foldName(literalPattern);
  const patternSegments = splitSegments(absolutePattern);
  // A glob on a dot entry of the root may reach a kernel namespace (`/.vol`).
  if (/^[.*?[]/.test(patternSegments[0] ?? '')) {
    return true;
  }
  const homeTargets = [...SECRET_HOME_DIRS, ...SECRET_HOME_PREFIXES].map((entry) =>
    splitSegments(foldName(path.join(HOME, entry))),
  );
  if (homeTargets.some((target) => canReach(patternSegments, target))) {
    return true;
  }
  if (mayMatchHomeDotFile(patternSegments)) {
    return true;
  }
  const last = patternSegments[patternSegments.length - 1] ?? '';
  // A recursive pattern ending on a dot-file glob may reach a dot file anywhere below it.
  if (
    patternSegments.some((segment) => segment.includes('**')) &&
    (last.startsWith('.') || isDotMatched) &&
    GLOB_CHARS.test(last)
  ) {
    return true;
  }
  if (!GLOB_CHARS.test(last)) {
    return isSecretPath(literalPattern.replace(/[*?[\]]/g, '_'));
  }

  return SECRET_SAMPLE_NAMES.some((sample) => mayMatchName(last, sample, isDotMatched));
};

/** True when a folded file or directory name is protected wherever it lies in the repository. */
const isProtectedName = (name) => PROTECTED_NAME_PATTERNS.some((pattern) => pattern.test(name));

/**
 * True when writing `absolutePath` would touch a protected path: the path is
 * inside a protected path, or contains one (deleting a parent directory), or
 * one of its components below the repository root is a protected name.
 */
export const isProtectedPath = (rawPath, repoRoot) => {
  // Compared on folded names: on macOS `HARNESS/mode` and `harneſſ/mode` are `harness/mode`.
  const absolutePath = foldName(normalizeAlias(rawPath));
  const root = foldName(normalizeAlias(repoRoot));
  for (const entry of [...PROTECTED_PATHS, ...TOOLCHAIN_PATHS]) {
    const protectedPath = path.join(root, foldName(entry));
    if (isInside(absolutePath, protectedPath) || isInside(protectedPath, absolutePath)) {
      return true;
    }
  }
  // A `.git` anywhere in the tree is a repository (or a link to one) whose
  // hooks and configuration run code outside the harness; the other names
  // are configuration files found next to the files a tool handles.
  if (isInside(absolutePath, root)) {
    return path.relative(root, absolutePath).split(path.sep).some(isProtectedName);
  }

  return false;
};

/**
 * Like `isProtectedPath`, for a pattern a tool expands itself (prettier,
 * eslint): true when the pattern may designate a protected path or a
 * directory that contains one.
 */
export const mayMatchProtected = (rawPattern, repoRoot) => {
  const literalPattern = normalizeAlias(rawPattern);
  if (!GLOB_CHARS.test(literalPattern)) {
    return isProtectedPath(literalPattern, repoRoot);
  }
  // `canReach` lets a `**` segment stand for any depth, so `src/**/*.ts`
  // reaches nothing protected while `**/*.ts` from the root does.
  const patternSegments = splitSegments(foldName(literalPattern));
  const root = foldName(normalizeAlias(repoRoot));

  return [...PROTECTED_PATHS, ...TOOLCHAIN_PATHS].some((entry) =>
    canReach(patternSegments, splitSegments(path.join(root, foldName(entry)))),
  );
};

/**
 * Locations outside the repository the agent may write: its scratch area in
 * the temporary directory and its own memory directory for this project.
 */
export const isAgentScratchPath = (rawPath) => {
  const absolutePath = normalizeAlias(rawPath);
  const uid = typeof process.getuid === 'function' ? process.getuid() : '';
  const scratchRoots = [`/private/tmp/claude-${uid}/`, `/tmp/claude-${uid}/`];
  if (scratchRoots.some((root) => absolutePath.startsWith(root))) {
    return true;
  }
  const memoryRoot = path.join(HOME, '.claude', 'projects');

  return isInside(absolutePath, memoryRoot) && /\/-[^/]*TafTafGo\/memory(\/|$)/.test(absolutePath);
};

const MAX_LINK_HOPS = 40;

/** Target of a symbolic link, or null when the path is not a link (or does not exist). */
const readLink = (candidate) => {
  try {
    return fs.lstatSync(candidate).isSymbolicLink() ? fs.readlinkSync(candidate) : null;
  } catch {
    return null;
  }
};

/** Raw path components, without the empty and `.` ones (`..` is kept). */
const rawSegments = (value) => value.split(path.sep).filter((s) => s !== '' && s !== '.');

/**
 * Resolves the symbolic links of `absolutePath` component by component, the
 * way the kernel does (a `..` after a link climbs from the link's target),
 * so a link inside the repository cannot hide a target outside it. A dangling
 * link is followed too: writing through it creates its target.
 */
export const realResolve = (absolutePath) => {
  // Kernel prefixes are stripped first: `/.nofollow/x` is walked as `/x`.
  const pending = rawSegments(
    normalizeAlias(path.isAbsolute(absolutePath) ? absolutePath : path.resolve(absolutePath)),
  );
  let resolved = path.sep;
  let hops = 0;
  while (pending.length > 0) {
    const segment = pending.shift() ?? '';
    if (segment === '..') {
      resolved = path.dirname(resolved);
      continue;
    }
    const candidate = path.join(resolved, segment);
    const link = readLink(candidate);
    if (link === null) {
      resolved = candidate;
      continue;
    }
    hops += 1;
    if (hops > MAX_LINK_HOPS) {
      // A link loop: the kernel refuses to open it, keep the literal path.
      return normalizeAlias(path.join(candidate, ...pending));
    }
    pending.unshift(...rawSegments(path.isAbsolute(link) ? normalizeAlias(link) : link));
    resolved = path.isAbsolute(link) ? path.sep : resolved;
  }

  return normalizeAlias(resolved);
};

const MAX_SCANNED_ENTRIES = 5000;
const MAX_SCAN_DEPTH = 4;

/** True when a directory holds a secret file within a bounded walk (a walk cut short counts as true). */
const containsSecretFile = (directory) => {
  let budget = MAX_SCANNED_ENTRIES;
  const walk = (current, depth) => {
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return false;
    }
    for (const entry of entries) {
      budget -= 1;
      if (budget < 0 || isSecretName(entry.name)) {
        return true;
      }
      const isWalkable =
        entry.isDirectory() &&
        depth < MAX_SCAN_DEPTH &&
        entry.name !== 'node_modules' &&
        entry.name !== '.git';
      if (isWalkable && walk(path.join(current, entry.name), depth + 1)) {
        return true;
      }
    }

    return false;
  };

  return walk(directory, 0);
};

/**
 * True when a credential location of the home (a secret directory or a
 * secret dot file) lies inside `absolutePath`: a recursive search there
 * reaches it whatever the file-name filter (`*.yml` under `~/.config`).
 */
export const containsCredentialPath = (absolutePath) => {
  const target = foldName(realResolve(absolutePath));

  return [...SECRET_HOME_DIRS, ...SECRET_HOME_PREFIXES].some((entry) =>
    isInside(foldName(path.join(HOME, entry)), target),
  );
};

/**
 * True when a recursive search from `absolutePath` could read a secret: the
 * path is secret, it contains a credential directory of the home, or a
 * secret file lies below it.
 */
export const mayContainSecrets = (absolutePath) => {
  const target = realResolve(absolutePath);
  if (isSecretPath(absolutePath) || isSecretPath(target)) {
    return true;
  }
  if (containsCredentialPath(target)) {
    return true;
  }
  let isDirectory = false;
  try {
    isDirectory = fs.statSync(target).isDirectory();
  } catch {
    isDirectory = false;
  }

  return isDirectory && containsSecretFile(target);
};

/**
 * `realResolve` of a shell word: the word is joined to `cwd` without the
 * lexical `..` folding of `path.resolve`, which the kernel does not do.
 */
export const realResolveWord = (value, cwd) => {
  const expanded = expandHome(value);

  return realResolve(path.isAbsolute(expanded) ? expanded : `${cwd}${path.sep}${expanded}`);
};

/**
 * Every path a word may designate from `cwd`: the lexical resolution, its
 * links followed, and the kernel's reading, where a `..` after a link climbs
 * from the link's target (`Containers/x/Data/Desktop/../.ssh` is `~/.ssh`
 * when `Desktop` links to `~/Desktop`). A check that must hold for the file
 * actually opened checks all of them.
 */
export const resolveViews = (value, cwd) => {
  const lexical = resolvePath(value, cwd);

  return [...new Set([lexical, realResolve(lexical), realResolveWord(value, cwd)])];
};
