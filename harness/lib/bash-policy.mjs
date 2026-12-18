/**
 * Allow-list policy for shell commands (Bash, Monitor, skill shell lines).
 *
 * Every simple command is classified as a read, a write, a git command or
 * the special `npm run harness:lock`. Anything the policy does not know is
 * denied: a new command must be added here, with its tests, by a human.
 *
 * Invariants (denied in every mode) are checked first; the mode only decides
 * between "allow" and "ask" for what remains.
 */
import fs from 'node:fs';
import path from 'node:path';

import { Mode } from './mode.mjs';
import {
  containsCredentialPath,
  foldName,
  HOME,
  isAgentScratchPath,
  isInside,
  isProtectedPath,
  isSecretPath,
  mayContainSecrets,
  mayMatchProtected,
  mayMatchSecret,
  normalizeAlias,
  realResolve,
  realResolveWord,
  resolvePath,
  resolveViews,
  SECRET_HOME_DIRS,
  SECRET_HOME_PREFIXES,
} from './paths.mjs';
import { expandGlob, mayGlobSegmentMatch, tokenize } from './shell.mjs';

export const GITHUB_REPOSITORY = 'CEDRIC-code1982/TafTafGo';

const Kind = { READ: 'read', WRITE: 'write', LOCK: 'lock' };

/** npm scripts that only produce git-ignored artefacts (coverage, caches). */
export const READ_NPM_SCRIPTS = [
  'typecheck',
  'lint',
  'format:check',
  'check:arch',
  'test',
  'test:coverage',
  'test:domain',
  'verify',
  'harness:test',
  'harness:check',
  'harness:status',
];

const HUMAN_ONLY_NPM_SCRIPTS = ['harness:unlock', 'harness:relock'];

const READ_COMMANDS = new Set([
  'basename',
  'cat',
  'cmp',
  'column',
  'comm',
  'cut',
  'date',
  'diff',
  'dirname',
  'du',
  'echo',
  'false',
  'file',
  'find',
  'grep',
  'head',
  'hexdump',
  'jq',
  'ls',
  'nl',
  'od',
  'printf',
  'pwd',
  'realpath',
  'rg',
  'sed',
  'sort',
  'stat',
  'tail',
  'test',
  'tr',
  'tree',
  'true',
  'uniq',
  'wc',
  'which',
]);

const WRITE_COMMANDS = new Set(['cp', 'mkdir', 'mv', 'rm', 'touch']);

/** Commands refused outright, each with the alternative to use. */
const DENIED_COMMANDS = {
  awk: 'awk exécute un langage complet : utiliser grep, sed -n, cut ou jq.',
  gawk: 'awk exécute un langage complet : utiliser grep, sed -n, cut ou jq.',
  bash: 'pas de shell imbriqué : écrire la commande directement.',
  sh: 'pas de shell imbriqué : écrire la commande directement.',
  zsh: 'pas de shell imbriqué : écrire la commande directement.',
  node: 'pas d’interpréteur libre : passer par un script npm (npm run …).',
  python: 'pas d’interpréteur libre : passer par un script npm (npm run …).',
  python3: 'pas d’interpréteur libre : passer par un script npm (npm run …).',
  perl: 'pas d’interpréteur libre : passer par un script npm (npm run …).',
  ruby: 'pas d’interpréteur libre : passer par un script npm (npm run …).',
  deno: 'pas d’interpréteur libre : passer par un script npm (npm run …).',
  osascript: 'automatisation macOS refusée.',
  vim: 'éditeur interactif refusé : utiliser l’outil Edit.',
  vi: 'éditeur interactif refusé : utiliser l’outil Edit.',
  ex: 'éditeur interactif refusé : utiliser l’outil Edit.',
  nano: 'éditeur interactif refusé : utiliser l’outil Edit.',
  sqlite3: 'sqlite3 exécute des commandes système : passer par Supabase.',
  make: 'make exécute des commandes arbitraires : passer par un script npm.',
  eval: 'eval refusé : écrire la commande directement.',
  source: 'source refusé : écrire la commande directement.',
  '.': 'source refusé : écrire la commande directement.',
  exec: 'exec refusé : écrire la commande directement.',
  xargs: 'xargs construit des commandes : les écrire directement.',
  env: 'l’environnement peut contenir des secrets et env lance des commandes : refusé.',
  printenv: 'l’environnement peut contenir des secrets : refusé.',
  export: 'pas de variable d’environnement : écrire la valeur en clair.',
  unset: 'pas de variable d’environnement.',
  set: 'pas de variable d’environnement.',
  sudo: 'élévation de privilèges refusée.',
  su: 'élévation de privilèges refusée.',
  chmod: 'changement de droits refusé : le demander à l’humain.',
  chown: 'changement de propriétaire refusé.',
  ln: 'liens symboliques refusés : ils permettent de sortir du dépôt.',
  dd: 'dd refusé.',
  kill: 'arrêter un processus se fait par l’outil dédié, pas par kill.',
  pkill: 'arrêter un processus se fait par l’outil dédié, pas par pkill.',
  killall: 'arrêter un processus se fait par l’outil dédié.',
  open: 'ouverture d’applications refusée.',
  security: 'accès au trousseau refusé.',
  docker: 'Docker donne un accès équivalent à root : le laisser à l’humain.',
  curl: 'pas de requête réseau libre : utiliser WebFetch, ou gh pour GitHub.',
  wget: 'pas de requête réseau libre : utiliser WebFetch.',
  tee: 'tee écrit des fichiers : utiliser l’outil Write.',
  glab: 'ce projet ne contacte jamais GitLab.',
  eas: 'les builds EAS partent de la CI, sur tag : pas depuis l’agent.',
  ssh: 'connexion distante refusée.',
  scp: 'copie distante refusée.',
  rsync: 'copie de masse refusée : utiliser cp dans le dépôt.',
  crontab: 'tâches planifiées refusées.',
  launchctl: 'services macOS refusés.',
  defaults: 'préférences macOS refusées.',
  npx: '',
  git: '',
};

const deny = (reason) => ({ deny: reason });
const read = (extra = {}) => ({ kind: Kind.READ, ...extra });
const write = (extra = {}) => ({ kind: Kind.WRITE, ...extra });

// ---------------------------------------------------------------------------
// Path checks
// ---------------------------------------------------------------------------

/**
 * Values a word may be read as a path: itself, after `=`, after `:`, and
 * after any letter of a short option group. Option parsers let the value of
 * a value-taking letter follow other flags (`-Lf.env`, `-qF<path>`, `-dF<path>`),
 * so every suffix after the leading run of option letters is a candidate,
 * with and without surrounding spaces (sed reads `-ew file` as `w file`).
 */
const pathCandidates = (value) => {
  const candidates = new Set([value]);
  const equal = value.indexOf('=');
  if (equal !== -1) {
    candidates.add(value.slice(equal + 1));
  }
  const colon = value.lastIndexOf(':');
  if (colon !== -1) {
    candidates.add(value.slice(colon + 1));
  }
  if (/^-[^-]/.test(value) && value.length > 2) {
    const letters = /^-[A-Za-z0-9]*/.exec(value)[0].length;
    for (let start = 2; start <= Math.min(letters, value.length - 1); start += 1) {
      candidates.add(value.slice(start));
      candidates.add(value.slice(start).trim());
    }
  }
  candidates.delete('');

  return [...candidates];
};

const expandWordPaths = (value, isGlob, cwd) => {
  const absolutePath = resolvePath(value, cwd);
  if (!isGlob) {
    return [absolutePath];
  }
  const matches = expandGlob(absolutePath);
  if (matches === null) {
    return null;
  }

  return matches.length > 0 ? matches : [absolutePath];
};

/**
 * True when a glob word climbs with `..` after a wildcard segment: each match
 * may be a link, from whose target the kernel climbs, and the lexical
 * expansion cannot tell where that lands.
 */
const hasParentAfterGlob = (value) => {
  const segments = value.split('/');
  const firstGlob = segments.findIndex((segment) => /[*?[]/.test(segment));

  return firstGlob !== -1 && segments.slice(firstGlob + 1).includes('..');
};

/** Denies when any word, read as a path from any possible cwd, designates a secret. */
const checkSecretWords = (words, cwds) => {
  for (const word of words) {
    for (const candidate of pathCandidates(word.value)) {
      if (word.glob && hasParentAfterGlob(candidate)) {
        return `motif ambigu (.. après un joker) : ${word.value}`;
      }
      for (const cwd of cwds) {
        // The kernel's reading of the word counts too: a `..` after a link
        // climbs from the link's target, not from the link's parent.
        const kernelWord = realResolveWord(candidate, cwd);
        for (const view of [...new Set([resolvePath(candidate, cwd), kernelWord])]) {
          const reason = checkSecretView(view, word);
          if (reason !== null) {
            return reason;
          }
        }
      }
    }
  }

  return null;
};

/** Denies when an absolute word (a glob or a literal path) may designate a secret. */
const checkSecretView = (view, word) => {
  const pattern = resolvePath(view, path.sep);
  const paths = expandWordPaths(pattern, word.glob, path.sep);
  if (paths === null) {
    return `motif trop large : ${word.value}`;
  }
  // A glob that matches nothing today may match a secret tomorrow (or
  // under another shell option): judge the pattern itself.
  if (word.glob && paths.length === 1 && paths[0] === pattern && mayMatchSecret(pattern)) {
    return `motif qui peut désigner un fichier de secrets refusé : ${word.value}`;
  }
  for (const candidatePath of paths) {
    if (isSecretPath(candidatePath) || isSecretPath(realResolve(candidatePath))) {
      return `accès à un fichier de secrets refusé : ${word.value}`;
    }
  }

  return null;
};

/** Denies a write target outside the repository, protected or secret. */
const checkWriteTarget = (value, isGlob, ctx) => {
  if (isGlob && hasParentAfterGlob(value)) {
    return `motif ambigu (.. après un joker) : ${value}`;
  }
  for (const cwd of ctx.cwds) {
    const paths = expandWordPaths(value, isGlob, cwd);
    if (paths === null) {
      return `motif trop large : ${value}`;
    }
    // Without a glob, also resolve the word the way the kernel does: a `..`
    // after a symbolic link climbs from the link's target.
    const kernelTargets = isGlob ? [] : [realResolveWord(value, cwd)];
    for (const candidatePath of paths) {
      for (const target of [candidatePath, realResolve(candidatePath), ...kernelTargets]) {
        if (!isInside(target, ctx.repoRoot) && !isAgentScratchPath(target)) {
          return `écriture hors du dépôt refusée : ${value}`;
        }
        if (isProtectedPath(target, ctx.repoRoot)) {
          return `chemin protégé par le harness (modifiable par un humain seulement) : ${value}`;
        }
        if (isSecretPath(target)) {
          return `fichier de secrets refusé : ${value}`;
        }
      }
    }
  }

  return null;
};

// ---------------------------------------------------------------------------
// Option helpers
// ---------------------------------------------------------------------------

const splitDashDash = (args) => {
  const index = args.indexOf('--');
  if (index === -1) {
    return { options: args, rest: [], hasDashDash: false };
  }

  return { options: args.slice(0, index), rest: args.slice(index + 1), hasDashDash: true };
};

const longName = (arg) => (arg.startsWith('--') ? arg.slice(2).split('=')[0] : null);

/**
 * True when an argument is one of the long options, including the unique
 * prefixes git and many CLIs accept (`--no-veri` for `--no-verify`).
 */
const hasLong = (args, names) =>
  args.some((arg) => {
    const name = longName(arg);

    return name !== null && name.length >= 2 && names.some((n) => n.startsWith(name));
  });

/** True when a short option group (`-abc`) holds one of the letters. */
const hasShort = (args, letters) =>
  args.some((arg) => /^-[^-]/.test(arg) && [...arg.slice(1)].some((c) => letters.includes(c)));

/**
 * Operands of a command: words that are neither options nor the value of one
 * of `valueOptions`. Every word after `--` is an operand, even one that
 * starts with `-` (`uniq -- -x OUT` has two operands).
 */
const positionals = (args, valueOptions = []) => {
  const result = [];
  let skipNext = false;
  for (const [index, arg] of args.entries()) {
    if (skipNext) {
      skipNext = false;
      continue;
    }
    if (arg === '--') {
      result.push(...args.slice(index + 1));
      break;
    }
    if (valueOptions.includes(arg)) {
      skipNext = true;
      continue;
    }
    if (arg.startsWith('-') && arg !== '-') {
      continue;
    }
    result.push(arg);
  }

  return result;
};

// ---------------------------------------------------------------------------
// Read commands
// ---------------------------------------------------------------------------

/** Accepts only sed scripts made of print, delete, quit, substitute and transliterate. */
const isSafeSedScript = (script) => {
  const address = String.raw`(?:\d+|\$|/(?:[^/\\]|\\.)*/)`;
  const range = `(?:${address}(?:,${address})?)?!?`;
  const commands = script.split(/[;\n]/).map((c) => c.trim());
  for (const command of commands) {
    if (command === '') {
      continue;
    }
    const match = new RegExp(`^${range}\\s*(.*)$`).exec(command);
    if (match === null) {
      return false;
    }
    const body = match[1];
    if (/^[pdqQ=nNlg]?$/.test(body)) {
      continue;
    }
    if (!/^[sy]/.test(body) || body.length < 2) {
      return false;
    }
    const delimiter = body[1];
    if (/[\sA-Za-z0-9\\]/.test(delimiter)) {
      return false;
    }
    let count = 0;
    let i = 2;
    while (i < body.length && count < 2) {
      if (body[i] === '\\') {
        i += 2;
        continue;
      }
      if (body[i] === delimiter) {
        count += 1;
      }
      i += 1;
    }
    if (count < 2) {
      return false;
    }
    const flags = body.slice(i);
    const allowedFlags = body[0] === 's' ? /^[gpiIm0-9]*$/ : /^$/;
    if (!allowedFlags.test(flags)) {
      return false;
    }
  }

  return true;
};

/** Flag letters of BSD and GNU sed that take no value and touch no file. */
const SED_FLAG_LETTERS = ['n', 'E', 'r', 's', 'u', 'z', 'a'];

/** Long options of GNU sed that take no value and touch no file. */
const SED_LONG_FLAGS = [
  'quiet',
  'silent',
  'regexp-extended',
  'posix',
  'debug',
  'separate',
  'unbuffered',
  'null-data',
  'zero-terminated',
  'sandbox',
];

/**
 * Splits sed arguments the way getopt reads them: `-e` takes the rest of its
 * group or the next word (`-ep`, `-e p`, `-ne p`, `'-ew file'`), as does
 * `--expression` (`=` or next word, unique prefixes included). Returns the
 * scripts, or a refusal for `-i`, `-I`, `-f`, `-l` and every unknown option.
 */
const parseSedArgs = (args) => {
  const scripts = [];
  const operands = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--') {
      operands.push(...args.slice(index + 1));
      break;
    }
    const name = longName(arg);
    if (name !== null) {
      const equal = arg.indexOf('=');
      if (name.length >= 3 && 'expression'.startsWith(name)) {
        scripts.push(equal === -1 ? (args[index + 1] ?? '') : arg.slice(equal + 1));
        index += equal === -1 ? 1 : 0;
        continue;
      }
      if (equal === -1 && SED_LONG_FLAGS.includes(name)) {
        continue;
      }

      return { reason: `option sed refusée : ${arg}` };
    }
    if (!/^-./.test(arg)) {
      operands.push(arg);
      continue;
    }
    for (let letter = 1; letter < arg.length; letter += 1) {
      const c = arg[letter];
      if (c === 'e') {
        const attached = arg.slice(letter + 1);
        scripts.push(attached === '' ? (args[index + 1] ?? '') : attached);
        index += attached === '' ? 1 : 0;
        break;
      }
      if (!SED_FLAG_LETTERS.includes(c)) {
        return {
          reason:
            'sed -i, -I, -f ou option inconnue refusés : modifier un fichier passe par l’outil Edit.',
        };
      }
    }
  }
  // Without -e, the first operand is the script; with one, every operand is a file.
  if (scripts.length === 0 && operands.length > 0) {
    scripts.push(operands[0]);
  }

  return { scripts };
};

const evaluateSed = (args) => {
  const parsed = parseSedArgs(args);
  if (parsed.reason !== undefined) {
    return deny(parsed.reason);
  }
  if (!parsed.scripts.every(isSafeSedScript)) {
    return deny('script sed refusé : seuls p, d, q, =, s et y sont admis (pas de w, r ni e).');
  }

  return read();
};

const FIND_DENIED = [
  '-delete',
  '-exec',
  '-execdir',
  '-ok',
  '-okdir',
  '-fprint',
  '-fprint0',
  '-fprintf',
  '-fls',
];

/** True when `candidate` exists and is a directory (links followed). */
const isDirectory = (candidate) => {
  try {
    return fs.statSync(candidate).isDirectory();
  } catch {
    return false;
  }
};

/**
 * Every directory the words may designate once the shell has expanded them
 * (a glob such as `~/*` or `../*` names directories outside the repository),
 * read as a path from any possible cwd and after `=` (`--to-file=dir`).
 * Null when a glob is too broad to expand.
 */
const searchedDirectories = (words, ctx) => {
  const directories = [];
  for (const cwd of ctx.cwds) {
    for (const word of words) {
      for (const candidate of pathCandidates(word.value)) {
        const matches = word.glob ? expandWordPaths(candidate, true, cwd) : [candidate];
        if (matches === null) {
          return null;
        }
        for (const match of matches) {
          directories.push(...resolveViews(match, cwd).filter(isDirectory));
        }
      }
    }
  }

  return [...new Set(directories)];
};

/**
 * True when a glob may name a credential directory of the home, whether or
 * not it exists today: its fixed base (the segments before the first
 * wildcard) holds one, and that wildcard segment may match the next segment
 * of its path. What the glob expands to depends on the machine (`~/*` meets
 * `~/Library` on macOS, only `~/work` on a Linux CI runner), so the decision
 * must not.
 */
const mayGlobNameCredentialArea = (absolutePattern) => {
  const segments = absolutePattern.split(path.sep).filter((segment) => segment !== '');
  const firstGlob = segments.findIndex((segment) => /[*?[]/.test(segment));
  if (firstGlob === -1) {
    return false;
  }
  const base = path.sep + segments.slice(0, firstGlob).join(path.sep);
  // Both sides in the same spelling: `/private/var` and `/var` are one place.
  const bases = [...new Set([base, realResolve(base)].map((p) => foldName(normalizeAlias(p))))];
  for (const entry of [...SECRET_HOME_DIRS, ...SECRET_HOME_PREFIXES]) {
    const credential = foldName(normalizeAlias(path.join(HOME, entry)));
    for (const candidate of bases) {
      const relative = path.relative(candidate, credential);
      if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) {
        continue;
      }
      if (mayGlobSegmentMatch(foldName(segments[firstGlob]), relative.split(path.sep)[0])) {
        return true;
      }
    }
  }

  return false;
};

/** True when a glob word, read from any possible cwd, may name a credential area. */
const mayWordsNameCredentialArea = (words, ctx) =>
  words.some(
    (word) =>
      word.glob &&
      ctx.cwds.some((cwd) =>
        pathCandidates(word.value).some((candidate) =>
          mayGlobNameCredentialArea(resolvePath(candidate, cwd)),
        ),
      ),
  );

/**
 * Denies a search that could read a secret below a directory: every word
 * that is (or expands to) an existing directory is checked, or the current
 * directory when none is and the search is recursive. `diff` compares the
 * files of two directories even without `-r`, so a directory operand is
 * enough there.
 */
const checkDirectorySearch = (words, ctx, { isRecursive, isFiltered = false }) => {
  const directories = searchedDirectories(words, ctx);
  if (directories === null) {
    return deny('motif trop large pour une recherche dans des dossiers.');
  }
  if (mayWordsNameCredentialArea(words, ctx)) {
    return deny(
      'motif qui peut désigner un dossier de secrets du dossier personnel : viser un sous-dossier précis.',
    );
  }
  if (directories.length === 0 && !isRecursive) {
    return read();
  }
  const targets = directories.length > 0 ? directories : ctx.cwds;
  for (const target of targets) {
    // A name filter cannot exclude a credential directory of the home:
    // `--include=config` still reads `~/.ssh/config`.
    const isCredentialArea =
      isSecretPath(target) || isSecretPath(realResolve(target)) || containsCredentialPath(target);
    if (isCredentialArea || (!isFiltered && mayContainSecrets(target))) {
      return deny(
        'recherche dans un dossier qui contient des secrets : viser un sous-dossier ou filtrer par type de fichier.',
      );
    }
  }

  return read();
};

/**
 * Values given to grep's `-d ACTION` / `--directories=ACTION` (short groups
 * and unique long prefixes included). Any action but `read` or `skip`
 * (`recurse`, or an abbreviation GNU grep accepts) makes the search recursive.
 */
const grepDirectoryActions = (args) => {
  const actions = [];
  for (const [index, arg] of args.entries()) {
    const name = longName(arg);
    if (name !== null) {
      if (name.length >= 2 && 'directories'.startsWith(name)) {
        const equal = arg.indexOf('=');
        actions.push(equal === -1 ? (args[index + 1] ?? '') : arg.slice(equal + 1));
      }
      continue;
    }
    if (/^-[^-]/.test(arg) && arg.includes('d')) {
      const attached = arg.slice(arg.indexOf('d') + 1).replace(/^=/, '');
      actions.push(attached === '' ? (args[index + 1] ?? '') : attached);
    }
  }

  return actions;
};

/**
 * ugrep, which the interactive shell may run as `grep`, also recurses with a
 * depth (`-3`, `--depth=3`), and searches a directory operand one level deep
 * without any option: a directory operand is checked whatever the options.
 */
const isRecursiveGrep = (args) =>
  hasShort(args, ['r', 'R', ...'0123456789']) ||
  hasLong(args, ['recursive', 'dereference-recursive', 'depth']) ||
  grepDirectoryActions(args).some((action) => !['read', 'skip'].includes(action));

/**
 * The shape of a search command line: the indexes of its operands (the
 * pattern excluded) and the values of its options. `valueLetters` and
 * `valueLongs` list only the options that always take a value, so that a
 * word is never wrongly read as an option value: an unknown option counts
 * as a flag, which only turns more words into operands.
 */
const parseSearchArgs = (args, { valueLetters, valueLongs, patternLetters, patternLongs }) => {
  const operands = [];
  const values = [];
  let hasPatternOption = false;
  const addValue = (option, value) => {
    values.push({ option, value });
    hasPatternOption =
      hasPatternOption || patternLetters.includes(option) || patternLongs.includes(option);
  };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--') {
      for (let rest = index + 1; rest < args.length; rest += 1) {
        operands.push(rest);
      }
      break;
    }
    const name = longName(arg);
    if (name !== null) {
      const equal = arg.indexOf('=');
      if (equal !== -1) {
        addValue(name, arg.slice(equal + 1));
      } else if (valueLongs.includes(name)) {
        addValue(name, args[index + 1] ?? '');
        index += 1;
      }
      continue;
    }
    if (!/^-./.test(arg)) {
      operands.push(index);
      continue;
    }
    for (let letter = 1; letter < arg.length; letter += 1) {
      if (valueLetters.includes(arg[letter])) {
        const attached = arg.slice(letter + 1);
        addValue(arg[letter], attached === '' ? (args[index + 1] ?? '') : attached);
        index += attached === '' ? 1 : 0;
        break;
      }
    }
  }
  const firstIsPattern = !hasPatternOption && operands.length > 0;

  return { operands: firstIsPattern ? operands.slice(1) : operands, values };
};

/** True when every glob of a name filter selects only names that cannot be secrets. */
const areSafeNameFilters = (globs) =>
  globs.length > 0 &&
  globs.every((glob) => {
    const patterns = expandBraces(glob);

    return (
      patterns !== null &&
      patterns.every(
        (pattern) =>
          pattern !== '' &&
          !pattern.startsWith('!') &&
          !pattern.includes('/') &&
          !mayMatchSecret(path.join('/', 'x', pattern), { isDotMatched: true }),
      )
    );
  });

/** ripgrep file types whose globs cannot select a secret file name. */
const SAFE_SEARCH_TYPES = ['ts', 'js', 'sql', 'md', 'markdown', 'css', 'html', 'swift', 'kotlin'];

const GREP_SPEC = {
  valueLetters: ['e', 'f', 'm', 'A', 'B', 'd', 'D'],
  valueLongs: [
    ...['regexp', 'file', 'max-count', 'after-context', 'before-context', 'directories'],
    ...['devices', 'include', 'exclude', 'exclude-dir', 'include-dir', 'exclude-from'],
    ...['include-from', 'label', 'binary-files'],
  ],
  patternLetters: ['e', 'f'],
  patternLongs: ['regexp', 'file'],
};

const RG_SPEC = {
  valueLetters: ['e', 'f', 'g', 't', 'T', 'm', 'A', 'B', 'C', 'M', 'j', 'E', 'r', 'd'],
  valueLongs: [
    ...['regexp', 'file', 'glob', 'iglob', 'type', 'type-not', 'type-add', 'type-clear'],
    ...['max-count', 'after-context', 'before-context', 'context', 'max-columns', 'threads'],
    ...['encoding', 'replace', 'max-depth', 'max-filesize', 'ignore-file', 'pre', 'pre-glob'],
    ...['path-separator', 'sort', 'sortr', 'colors', 'color'],
  ],
  patternLetters: ['e', 'f'],
  patternLongs: ['regexp', 'file'],
};

const evaluateGrep = (args, ctx, words) => {
  const { operands, values } = parseSearchArgs(args, GREP_SPEC);
  const includes = values.filter((v) => v.option === 'include').map((v) => v.value);

  return checkDirectorySearch(
    operands.map((index) => words[index]),
    ctx,
    {
      isRecursive: isRecursiveGrep(args),
      isFiltered: areSafeNameFilters(includes),
    },
  );
};

const evaluateRg = (args, ctx, words) => {
  if (hasLong(args, ['pre', 'pre-glob'])) {
    return deny('rg --pre exécute une commande.');
  }
  const { operands, values } = parseSearchArgs(args, RG_SPEC);
  const of = (names) => values.filter((v) => names.includes(v.option)).map((v) => v.value);
  const positiveGlobs = of(['g', 'glob', 'iglob']).filter((glob) => !glob.startsWith('!'));
  const types = of(['t', 'type']);
  // A type redefined on the command line (`--type-add 'ts:*.env'`) is no longer safe.
  const isTypeFiltered =
    types.length > 0 &&
    of(['type-add', 'type-clear']).length === 0 &&
    types.every((type) => SAFE_SEARCH_TYPES.includes(type));
  // ripgrep's globs take precedence over its types.
  const isFiltered = positiveGlobs.length > 0 ? areSafeNameFilters(positiveGlobs) : isTypeFiltered;

  return checkDirectorySearch(
    operands.map((index) => words[index]),
    ctx,
    {
      isRecursive: true,
      isFiltered,
    },
  );
};

/** An object key named `env` (`{env: .x}`, `{a: 1, env: 2}`): a key, not the builtin. */
const JQ_ENV_KEY = /([{,]\s*)env(\s*:)/g;

/**
 * True when a jq filter may call the `env` builtin or name `$ENV` (jq reads
 * `$ ENV` too). A field (`.env`, `.value.env`) and an object key are not the
 * builtin.
 */
const mayReadEnvironment = (filter) =>
  /(?<!\w)ENV(?!\w)/.test(filter) ||
  /(?<![\w$.@])env(?!\w)/.test(filter.replace(JQ_ENV_KEY, '$1key$2'));

/** True when a jq filter loads a module or a data file (`import @text "x" as $x;`). */
const JQ_MODULES = /(?<![\w$.@"])(?:import|include)\s*(?:@\w+\s*)?"|(?<![\w$.@])modulemeta(?!\w)/;

/** jq options followed by values that are never a filter nor a file to read as input. */
const JQ_VALUE_COUNTS = {
  '--arg': 2,
  '--argjson': 2,
  '--slurpfile': 2,
  '--rawfile': 2,
  '--indent': 1,
};

/**
 * The words jq may evaluate as its filter: the first operand, and every
 * other operand that is not an existing file, so that a misread option
 * value never hides the real filter. Values of `--arg` and the like are
 * strings, never evaluated; after `--args` or `--jsonargs` the operands are
 * values too.
 */
const jqFilterCandidates = (args, ctx) => {
  const operands = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (Object.hasOwn(JQ_VALUE_COUNTS, arg)) {
      index += JQ_VALUE_COUNTS[arg];
      continue;
    }
    if (arg !== '-' && arg.startsWith('-')) {
      continue;
    }
    operands.push(arg);
  }
  const isFile = (value) => ctx.cwds.some((cwd) => fs.existsSync(resolvePath(value, cwd)));

  return operands.filter((value, index) => index === 0 || !isFile(value));
};

/**
 * jq reads the whole environment through `env` and `$ENV`, and loads modules
 * and JSON data files (`import "x" as $x`) from its library path (`-L`,
 * `~/.jq`): both are refused, as is a filter read from a file, which cannot
 * be checked.
 */
const evaluateJq = (args, ctx) => {
  if (hasShort(args, ['L', 'f']) || hasLong(args, ['library-path', 'from-file'])) {
    return deny('jq -L et -f refusés : écrire le filtre en clair, sans module.');
  }
  const filters = jqFilterCandidates(args, ctx);
  if (filters.some(mayReadEnvironment)) {
    return deny('jq : env et $ENV exposent l’environnement, qui peut contenir des secrets.');
  }
  if (filters.some((filter) => JQ_MODULES.test(filter))) {
    return deny('jq : import, include et modulemeta chargent des fichiers hors du filtre.');
  }

  return read();
};

/** GNU options that read the names of the files to open from another file. */
const FILE_LIST_OPTIONS = ['files0-from'];

const READ_VALIDATORS = {
  sed: evaluateSed,
  grep: evaluateGrep,
  diff: (args, ctx, words) =>
    checkDirectorySearch(words, ctx, {
      isRecursive: hasShort(args, ['r']) || hasLong(args, ['recursive']),
    }),
  find: (args) =>
    args.some((a) => FIND_DENIED.includes(a))
      ? deny('find -exec, -delete et -fprint refusés : lister seulement.')
      : read(),
  sort: (args) => {
    if (hasShort(args, ['o']) || hasLong(args, ['output'])) {
      return deny('sort -o écrit un fichier : utiliser l’outil Write.');
    }
    if (hasLong(args, ['compress-program', ...FILE_LIST_OPTIONS])) {
      return deny(
        'sort --compress-program exécute un programme et --files0-from lit des chemins non vérifiés.',
      );
    }

    return read();
  },
  wc: (args) =>
    hasLong(args, FILE_LIST_OPTIONS)
      ? deny('wc --files0-from lit des chemins non vérifiés : les nommer directement.')
      : read(),
  jq: evaluateJq,
  uniq: (args) =>
    positionals(args, ['-f', '-s', '-w', '--skip-fields', '--skip-chars', '--check-chars']).length >
    1
      ? deny('uniq avec un fichier de sortie refusé.')
      : read(),
  tree: (args) => (hasShort(args, ['o', 'R']) ? deny('tree -o ou -R écrit des fichiers.') : read()),
  file: (args) => (hasShort(args, ['C']) ? deny('file -C écrit un fichier.') : read()),
  rg: evaluateRg,
  date: (args) =>
    hasShort(args, ['s']) || positionals(args).some((a) => !a.startsWith('+'))
      ? deny('date ne sert qu’à lire l’heure.')
      : read(),
};

const evaluateCd = (args, ctx) => {
  if (args.length !== 1 || args[0].startsWith('-')) {
    return deny('cd prend un seul répertoire du dépôt.');
  }
  const target = realResolve(resolvePath(args[0], ctx.cwds[0]));
  if (!isInside(target, ctx.repoRoot)) {
    return deny('cd hors du dépôt refusé.');
  }
  const cwds = ctx.cwds.map((cwd) => realResolve(resolvePath(args[0], cwd)));
  for (const cwd of cwds) {
    if (!isInside(cwd, ctx.repoRoot)) {
      return deny('cd hors du dépôt refusé.');
    }
  }

  return read({ cwds });
};

// ---------------------------------------------------------------------------
// Write commands
// ---------------------------------------------------------------------------

const WRITE_VALUE_OPTIONS = {
  mkdir: ['-m'],
  touch: ['-r', '-t', '-d', '-A'],
  cp: [],
  mv: [],
  rm: [],
};

const evaluateWriteCommand = (name, words, ctx) => {
  const args = words.map((w) => w.value);
  if (
    hasLong(args, ['target-directory']) ||
    ((name === 'cp' || name === 'mv') && hasShort(args, ['t']))
  ) {
    return deny(`${name} -t refusé : donner la destination en dernier argument.`);
  }
  if (name === 'cp' && (hasShort(args, ['l', 's']) || hasLong(args, ['link', 'symbolic-link']))) {
    // A link shares the protected file it points to: writing it later writes the original.
    return deny('cp -l ou -s refusé : un lien partage le fichier d’origine.');
  }
  const targets = [];
  let isEndOfOptions = false;
  let skipNext = false;
  for (const word of words) {
    if (skipNext) {
      skipNext = false;
      continue;
    }
    if (!isEndOfOptions && word.value === '--') {
      isEndOfOptions = true;
      continue;
    }
    // BSD utilities stop parsing options at the first operand, and a word
    // such as `-/../x` is a path whatever its position: both are operands.
    const isOption =
      !isEndOfOptions &&
      targets.length === 0 &&
      word.value.startsWith('-') &&
      word.value !== '-' &&
      !word.value.includes('/');
    if (isOption) {
      skipNext = WRITE_VALUE_OPTIONS[name].includes(word.value);
      continue;
    }
    targets.push(word);
  }
  if (targets.length === 0) {
    return deny(`${name} sans argument.`);
  }
  // cp reads its sources; only the destination is written.
  const written = name === 'cp' ? targets.slice(-1) : targets;
  for (const target of written) {
    const reason = checkWriteTarget(target.value, target.glob, ctx);
    if (reason !== null) {
      return deny(reason);
    }
  }
  // A recursive copy or a move of a directory that holds secrets would put
  // them where the agent may read them.
  const sources = name === 'cp' || name === 'mv' ? targets.slice(0, -1) : [];
  for (const source of sources) {
    for (const cwd of ctx.cwds) {
      const paths = [
        ...(expandWordPaths(source.value, source.glob, cwd) ?? [resolvePath(source.value, cwd)]),
        ...(source.glob ? [] : [realResolveWord(source.value, cwd)]),
      ];
      if (paths.some((candidate) => mayContainSecrets(candidate))) {
        return deny(`copie d’un dossier qui contient des secrets refusée : ${source.value}`);
      }
    }
  }

  return write();
};

// ---------------------------------------------------------------------------
// git
// ---------------------------------------------------------------------------

const GIT_READ_SUBCOMMANDS = new Set([
  'blame',
  'cat-file',
  'check-ignore',
  'cherry',
  'count-objects',
  'describe',
  'diff',
  'for-each-ref',
  'fsck',
  'grep',
  'log',
  'ls-files',
  'ls-tree',
  'merge-base',
  // --write-tree adds objects to the database but moves no ref.
  'merge-tree',
  'name-rev',
  'rev-list',
  'rev-parse',
  'shortlog',
  'show',
  'show-branch',
  'show-ref',
  'status',
  'version',
]);

const PROTECTED_BRANCHES = ['main', 'master', 'develop'];

const isProtectedBranch = (name) => PROTECTED_BRANCHES.includes(name.toLowerCase());

const PUSH_LONG_ALLOWED = [
  'set-upstream',
  'quiet',
  'verbose',
  'porcelain',
  'dry-run',
  'progress',
  'no-progress',
  'atomic',
];
const PUSH_SHORT_ALLOWED = ['u', 'q', 'v', 'n'];

const checkPushBranch = (branch) => {
  if (branch === null) {
    return 'HEAD détachée : pousser une branche nommée.';
  }
  if (isProtectedBranch(branch)) {
    return `push sur ${branch} refusé : passer par une branche et une PR.`;
  }

  return null;
};

/** Removes a leading `refs/heads/` or `heads/` (case-insensitive) from a ref name. */
const stripHeadsPrefix = (ref) => ref.replace(/^(?:refs\/)?heads\//i, '');

const evaluatePush = (args, ctx) => {
  const { options, rest } = splitDashDash(args);
  for (const option of options.filter((a) => a.startsWith('-') && a !== '-')) {
    const name = longName(option);
    const isAllowed =
      name !== null
        ? PUSH_LONG_ALLOWED.includes(name) && !option.includes('=')
        : [...option.slice(1)].every((c) => PUSH_SHORT_ALLOWED.includes(c));
    if (!isAllowed) {
      return deny(
        `option de git push refusée : ${option} (force, suppression, tags et miroir sont interdits).`,
      );
    }
  }
  const values = [...positionals(options), ...rest];
  const [remote, ...refspecs] = values;
  if (remote !== undefined && remote !== 'origin') {
    return deny('git push vers un autre remote qu’origin refusé.');
  }
  if (refspecs.length === 0 && ctx.branchMayChange === true) {
    return deny(
      'git push implicite après un changement de branche sur la même ligne : donner une refspec explicite.',
    );
  }
  if (refspecs.length === 0) {
    const reason = checkPushBranch(ctx.git.currentBranch());
    if (reason !== null) {
      return deny(reason);
    }
    const upstream = ctx.git.upstream();
    if (upstream !== null && isProtectedBranch(upstream.split('/').pop() ?? '')) {
      return deny(
        `la branche suit ${upstream} : pousser avec une refspec explicite vers une branche de travail.`,
      );
    }

    return write();
  }
  for (const refspec of refspecs) {
    // The shell expands `HEAD:develo?` against file names: a file created
    // earlier may turn the refspec into a push to a protected branch.
    if (refspec.startsWith('+') || /[*?[\]]/.test(refspec)) {
      return deny(`refspec refusée (force ou joker) : ${refspec}`);
    }
    if (refspec.split(':').length > 2) {
      return deny(`refspec avec plusieurs « : » refusée : ${refspec}`);
    }
    const colon = refspec.lastIndexOf(':');
    const source = colon === -1 ? refspec : refspec.slice(0, colon);
    let destination = colon === -1 ? refspec : refspec.slice(colon + 1);
    if (source === '') {
      return deny(`suppression de branche distante refusée : ${refspec}`);
    }
    const isHeadSource = source === 'HEAD' || source === '@';
    const sourceBranch = stripHeadsPrefix(source);
    // A branch created earlier on the line does not exist yet when the hook runs.
    const isCreatedBranch = (ctx.createdBranches ?? []).includes(sourceBranch);
    if (!isHeadSource && !ctx.git.isBranch(sourceBranch) && !isCreatedBranch) {
      return deny(
        `seules les branches locales se poussent (pas de tag ni de commit) : ${refspec}. Une branche créée sur la même ligne compte si elle est suivie de « && ».`,
      );
    }
    if (colon === -1 && isHeadSource && ctx.branchMayChange === true) {
      return deny(
        `${refspec} après un changement de branche sur la même ligne : donner la destination (HEAD:<branche>).`,
      );
    }
    if (colon === -1 && isHeadSource) {
      const branch = ctx.git.currentBranch();
      const reason = checkPushBranch(branch);
      if (reason !== null) {
        return deny(reason);
      }
      destination = branch ?? '';
    }
    // git completes a partial destination (`heads/develop`) against the
    // remote refs: only a plain branch name or refs/heads/<name> is accepted.
    destination = stripHeadsPrefix(destination);
    if (/^(refs|tags|remotes)\//i.test(destination)) {
      return deny(`seules les branches se poussent (pas de tag ni d’autre ref) : ${refspec}`);
    }
    if (isProtectedBranch(destination) || destination === 'HEAD') {
      return deny(`push vers ${destination} refusé : passer par une branche et une PR.`);
    }
  }

  return write();
};

const checkRemoteRefspecs = (args, command) => {
  const [remote, ...refspecs] = positionals(args);
  if (remote !== undefined && remote !== 'origin') {
    return `git ${command} depuis un autre remote qu’origin refusé.`;
  }
  if (refspecs.some((r) => r.includes(':') || r.startsWith('+'))) {
    return `refspec avec « : » ou « + » refusée pour git ${command}.`;
  }

  return null;
};

const evaluateBranch = (args) => {
  if (hasShort(args, ['D', 'f', 'M', 'C']) || hasLong(args, ['force', 'edit-description'])) {
    return deny('git branch -D, -f, -M, -C et --edit-description refusés.');
  }
  const isWriteFlag =
    hasShort(args, ['m', 'd', 'c', 'u']) ||
    hasLong(args, [
      'move',
      'delete',
      'copy',
      'set-upstream-to',
      'unset-upstream',
      'track',
      'no-track',
    ]);
  if (isWriteFlag) {
    return write();
  }
  const isListing =
    hasShort(args, ['l', 'a', 'r', 'v']) ||
    hasLong(args, [
      'list',
      'all',
      'remotes',
      'verbose',
      'show-current',
      'contains',
      'no-contains',
      'merged',
      'no-merged',
      'points-at',
    ]);
  if (positionals(args).length > 0 && !isListing) {
    return write();
  }

  return read();
};

const evaluateTag = (args) => {
  const isCreating =
    hasShort(args, ['a', 's', 'u', 'd', 'f', 'm', 'F', 'e']) ||
    hasLong(args, [
      'annotate',
      'sign',
      'local-user',
      'delete',
      'force',
      'message',
      'file',
      'edit',
      'create-reflog',
    ]);
  const isListing = hasShort(args, ['l']) || hasLong(args, ['list']);
  if (isCreating || (positionals(args).length > 0 && !isListing)) {
    return deny(
      'création ou suppression de tag réservée à l’humain (les tags déclenchent les builds).',
    );
  }

  return read();
};

/**
 * Denies a git pathspec git would read differently from the policy. git
 * matches its wildcards across `/` (`*hook.mjs` is `harness/hooks/hook.mjs`)
 * and reads `\\` as an escape (`harnes\\s` is `harness`), so a quoted
 * wildcard or a backslash is refused. An unquoted wildcard is expanded by the
 * shell first and accepted when it matches plain file names; when it matches
 * nothing, bash hands the pattern itself to git.
 */
const checkGitPathspec = (value, ctx, globValues) => {
  if (value.startsWith(':')) {
    return `pathspec magique refusé : ${value}`;
  }
  if (value.includes('\\')) {
    return `échappement dans un pathspec git refusé : ${value}`;
  }
  if (!/[*?[]/.test(value)) {
    return null;
  }
  if (!globValues.has(value)) {
    return `joker entre guillemets dans un pathspec git refusé : git l’étend à travers les dossiers (${value}). Nommer les chemins ou le dossier.`;
  }
  for (const cwd of ctx.cwds) {
    const matches = expandWordPaths(value, true, cwd);
    const isUnmatched =
      matches === null || (matches.length === 1 && matches[0] === resolvePath(value, cwd));
    if (isUnmatched || matches.some((match) => /[*?[\\]/.test(path.relative(cwd, match)))) {
      return `joker sans correspondance dans un pathspec git refusé : git l’étendrait lui-même à travers les dossiers (${value}).`;
    }
  }

  return null;
};

const evaluateGitPaths = (args, ctx, { valueOptions = [], globValues = new Set() } = {}) => {
  const { options, rest } = splitDashDash(args);
  const paths = [...positionals(options, valueOptions), ...rest];
  if (paths.length === 0) {
    return deny('chemin attendu.');
  }
  for (const value of paths) {
    const pathspecReason = checkGitPathspec(value, ctx, globValues);
    if (pathspecReason !== null) {
      return deny(pathspecReason);
    }
    const reason = checkWriteTarget(value, /[*?[]/.test(value), ctx);
    if (reason !== null) {
      return deny(reason);
    }
  }

  return write();
};

/**
 * git restore --staged without --worktree nor --source only unstages: it
 * rewrites index entries from HEAD, like git reset, and no file.
 */
const evaluateRestore = (args, ctx, globValues) => {
  const { options } = splitDashDash(args);
  const isIndexOnly =
    (hasLong(options, ['staged']) || hasShort(options, ['S'])) &&
    !hasLong(options, ['worktree', 'source']) &&
    !hasShort(options, ['W', 's']);
  if (isIndexOnly) {
    return write();
  }

  return evaluateGitPaths(args, ctx, { valueOptions: ['-s', '--source'], globValues });
};

const STASH_WITHOUT_PATHS =
  'git stash sans chemin refusé : il remettrait aussi à zéro les fichiers protégés que l’humain modifie. Nommer les chemins : git stash push -- src/…';

/**
 * git stash push reverts the stashed files to HEAD, like git restore: the
 * pathspec must be explicit and stay off the protected paths. An implicit
 * whole tree and the interactive `-p` are refused.
 */
const evaluateStashPush = (args, ctx, globValues) => {
  if (hasShort(args, ['p']) || hasLong(args, ['patch'])) {
    return deny('git stash -p refusé : mode interactif.');
  }
  const { options, rest } = splitDashDash(args);
  if ([...positionals(options, ['-m', '--message']), ...rest].length === 0) {
    return deny(STASH_WITHOUT_PATHS);
  }

  return evaluateGitPaths(args, ctx, { valueOptions: ['-m', '--message'], globValues });
};

const evaluateCheckout = (args, ctx) => {
  if (
    hasShort(args, ['f', 'B', 'p']) ||
    hasLong(args, ['force', 'ours', 'theirs', 'patch', 'overlay', 'pathspec-from-file']) ||
    args.includes('--')
  ) {
    return deny(
      'git checkout qui écrase des fichiers refusé : utiliser git switch ou git restore.',
    );
  }
  if (hasShort(args, ['b'])) {
    return write();
  }
  const targets = positionals(args);
  if (targets.length > 1) {
    return deny('git checkout <chemins> refusé : utiliser git restore.');
  }
  if (targets.length === 1 && ctx.cwds.some((cwd) => fs.existsSync(resolvePath(targets[0], cwd)))) {
    return deny(
      `« ${targets[0]} » est un chemin : utiliser git restore, ou git switch pour une branche.`,
    );
  }

  return write();
};

const evaluateReset = (args) => {
  const filtered = args.filter((a) => a !== '-q' && a !== '--quiet');
  const isUnstage =
    filtered.length === 0 ||
    filtered[0] === '--' ||
    (filtered[0] === 'HEAD' && (filtered.length === 1 || filtered[1] === '--'));
  if (!isUnstage) {
    return deny(
      'git reset limité à désindexer (git reset [HEAD] -- <chemins>) : pas de --hard ni de déplacement de branche.',
    );
  }

  return write();
};

/**
 * Configuration keys that may hold a credential: a helper, a URL with a
 * token (`url.<token>.insteadOf`), an `http.extraHeader`, an include of
 * another file, or any key named after a secret.
 */
const SENSITIVE_CONFIG_KEY =
  /^(credential|url|http|include|includeif)\.|token|password|passwd|secret|auth/i;

/** Long options of git config, to resolve abbreviations the way git does. */
const CONFIG_LONG_OPTIONS = [
  ...['get', 'get-all', 'get-regexp', 'get-urlmatch', 'get-color', 'get-colorbool', 'list'],
  ...['add', 'unset', 'unset-all', 'replace-all', 'rename-section', 'remove-section', 'edit'],
  ...['global', 'system', 'local', 'worktree', 'file', 'blob', 'includes', 'no-includes'],
  ...['type', 'no-type', 'bool', 'int', 'bool-or-int', 'path', 'expiry-date', 'default'],
  ...['show-origin', 'show-scope', 'name-only', 'null', 'fixed-value', 'regexp', 'all'],
  ...['value', 'url', 'comment', 'z'],
];

/**
 * The options a long argument may stand for: itself when it is exact, every
 * option it abbreviates otherwise (an ambiguous abbreviation counts as each
 * of them, which only over-blocks).
 */
const resolveConfigOption = (arg) => {
  const name = longName(arg);
  if (name === null) {
    return [];
  }
  if (CONFIG_LONG_OPTIONS.includes(name)) {
    return [name];
  }
  const candidates = CONFIG_LONG_OPTIONS.filter((option) => option.startsWith(name));

  return candidates.length > 0 ? candidates : [name];
};

const evaluateConfig = (args) => {
  const options = new Set(args.flatMap(resolveConfigOption));
  const has = (names) => names.some((name) => options.has(name));
  const [first] = args;
  if (args.some((arg) => resolveConfigOption(arg).some((n) => !CONFIG_LONG_OPTIONS.includes(n)))) {
    return deny('option de git config inconnue du harness.');
  }
  const isWriting =
    has(['add', 'unset', 'unset-all', 'replace-all', 'rename-section', 'remove-section', 'edit']) ||
    hasShort(args, ['e']) ||
    ['set', 'unset', 'rename-section', 'remove-section', 'edit'].includes(first);
  const isListing =
    has(['list', 'get-regexp', 'regexp']) || hasShort(args, ['l']) || first === 'list';
  const keys = positionals(args, ['--type', '--default', '-t']);
  // `git config <key>` with no value is the classic spelling of a read.
  const isPlainGet = !isWriting && keys.length === 1 && !['set', 'list', 'get'].includes(first);
  const isReading = isListing || has(['get', 'get-all']) || first === 'get' || isPlainGet;
  if (isWriting || !isReading) {
    return deny('git config en écriture réservé à l’humain.');
  }
  // ~/.gitconfig is a secret file: git config must not become a way to print
  // it, or any other INI file, nor to follow its includes.
  if (hasShort(args, ['f']) || has(['file', 'blob', 'includes', 'url', 'get-urlmatch'])) {
    return deny(
      'git config --file, --blob, --includes et --url refusés : lire la configuration du dépôt.',
    );
  }
  if (isListing && (!has(['local', 'worktree']) || has(['global', 'system']))) {
    return deny(
      'git config --list ou --get-regexp limité à --local : ~/.gitconfig peut contenir des jetons.',
    );
  }
  if (!isListing && keys.some((key) => SENSITIVE_CONFIG_KEY.test(key))) {
    return deny('lecture d’une clé de configuration qui peut contenir un jeton refusée.');
  }

  return read();
};

/**
 * True when a directory between `cwd` and the repository root (the root
 * excluded) holds a `.git`: git would then act on that nested repository,
 * whose branch and upstream the policy does not know.
 */
const isInNestedRepository = (cwd, repoRoot) => {
  let directory = cwd;
  while (isInside(directory, repoRoot) && !isInside(repoRoot, directory)) {
    if (fs.existsSync(path.join(directory, '.git'))) {
      return true;
    }
    directory = path.dirname(directory);
  }

  return false;
};

/** git diff reads files outside the index with --no-index, or implicitly with a path outside the repository. */
const evaluateGitDiff = (args, ctx) => {
  if (hasLong(args, ['no-index'])) {
    return deny('git diff --no-index refusé : il lit des fichiers hors du dépôt ou ignorés.');
  }
  for (const value of args.filter((a) => !a.startsWith('-'))) {
    for (const cwd of ctx.cwds) {
      const candidate = resolvePath(value, cwd);
      if (!isInside(candidate, ctx.repoRoot) && fs.existsSync(candidate)) {
        return deny(`git diff sur un chemin hors du dépôt refusé : ${value}`);
      }
    }
  }

  return read();
};

/**
 * A revision that names the stash: `stash`, `refs/stash`, `stash@{1}`,
 * `stash^@`, `main..stash`, `stash^{/msg}`… Its parents include the commit
 * of the untracked and ignored files (the `.env`) of a `git stash -u/-a`.
 */
// Only `stash` and `refs/stash` resolve to the stash: `feat/stash` is a branch.
const STASH_REVISION = /(?:^|refs\/|[=^]|\.\.)stash(?:$|[@^~:{]|\.\.)/i;

/** Options that make a history walk start from every ref, the stash included. */
const ALL_REFS_LONG = ['all', 'reflog', 'glob', 'stdin', 'alternate-refs'];

/** git log options that print file contents (patches, pickaxe matches). */
const CONTENT_LOG_SHORT = ['p', 'u', 'U', 'c', 'm', 'L', 'S', 'G'];
const CONTENT_LOG_LONG = [
  ...['patch', 'patch-with-stat', 'patch-with-raw', 'unified', 'cc', 'dd', 'remerge-diff'],
  ...['diff-merges', 'word-diff', 'word-diff-regex', 'color-words', 'binary', 'full-diff'],
  ...['pickaxe-regex', 'pickaxe-all', 'find-object', 'textconv', 'ext-diff'],
];

/** rev-list options that list blobs, whose contents cat-file then prints. */
const OBJECT_LISTING_LONG = ['objects', 'objects-edge', 'objects-edge-aggressive', 'missing'];

/**
 * True when a history walk is limited, after `--`, to plain paths of the
 * repository that are not secrets and hold none: the untracked commit of a
 * stash then contributes nothing but those paths.
 */
const isSafeHistoryPathspec = (pathspecs, ctx) =>
  pathspecs.length > 0 &&
  pathspecs.every(
    (value) =>
      !/^:|[*?[\\]/.test(value) &&
      ctx.cwds.every((cwd) => {
        const absolutePath = resolvePath(value, cwd);

        return isInside(absolutePath, ctx.repoRoot) && !mayContainSecrets(absolutePath);
      }),
  );

/**
 * Denies a read that may print the untracked commit of a stash, where the
 * ignored `.env` of a `git stash -u/-a` lives: any revision naming the stash,
 * a `:/<message>` search (it walks every ref), and a walk over all refs with
 * an option that prints contents. Reaching that commit by its hash stays
 * possible: the policy does not resolve object names.
 */
const checkStashExposure = (sub, args, ctx) => {
  const { options, rest } = splitDashDash(args);
  if (options.some((arg) => STASH_REVISION.test(arg) || arg.startsWith(':/'))) {
    return 'lecture du stash par une commande de lecture refusée : utiliser git stash list ou git stash show.';
  }
  const walksAllRefs = hasLong(options, ALL_REFS_LONG);
  const showsContent =
    (sub === 'log' &&
      (hasShort(options, CONTENT_LOG_SHORT) || hasLong(options, CONTENT_LOG_LONG))) ||
    sub === 'show' ||
    (sub === 'rev-list' && hasLong(options, OBJECT_LISTING_LONG));
  if (walksAllRefs && showsContent && !isSafeHistoryPathspec(rest, ctx)) {
    return `git ${sub} sur toutes les refs avec le contenu refusé : il inclut le commit des fichiers non suivis d’un stash. Limiter à des chemins après « -- » (ex. -- src).`;
  }
  if (
    sub === 'cat-file' &&
    hasLong(options, ['batch-all-objects']) &&
    hasLong(options, ['batch', 'batch-command'])
  ) {
    return 'git cat-file --batch-all-objects --batch refusé : il affiche aussi les objets du stash.';
  }
  if (sub === 'fsck' && hasLong(options, ['lost-found'])) {
    return 'git fsck --lost-found refusé : il écrit le contenu des objets perdus.';
  }

  return null;
};

/**
 * Names of the branches a `git switch -c` or `git checkout -b` creates, read
 * only from the plain spellings (`-c name`, `-cname`, `--create[=]name`):
 * another spelling is not tracked, which only over-blocks a later push.
 */
const createdBranchNames = (args, short, long) => {
  const names = [];
  for (const [index, arg] of args.entries()) {
    if (arg === '--') {
      break;
    }
    if (arg === `-${short}` || (long !== null && arg === `--${long}`)) {
      names.push(args[index + 1] ?? '');
    } else if (long !== null && arg.startsWith(`--${long}=`)) {
      names.push(arg.slice(long.length + 3));
    } else if (arg.startsWith(`-${short}`) && arg.length > 2) {
      names.push(arg.slice(2));
    }
  }

  // A name under refs/, tags/… would let git read the push source as another ref.
  return names.filter(
    (name) => /^[A-Za-z0-9][\w./-]*$/.test(name) && !/^(refs|heads|tags|remotes)\//i.test(name),
  );
};

/**
 * git remote takes `-v` / `--verbose` (and its prefixes) before any
 * subcommand: `git remote -v set-url origin URL` still rewrites the URL, so
 * the subcommand is read after those options. `prune` only drops stale
 * remote-tracking refs; every other subcommand changes where pushes go.
 */
const evaluateRemote = (args) => {
  let index = 0;
  while (
    index < args.length &&
    (/^-v+$/.test(args[index]) ||
      (args[index].length > 2 &&
        'verbose'.startsWith(args[index].slice(2)) &&
        args[index].startsWith('--')))
  ) {
    index += 1;
  }
  const subcommand = args[index];
  if (subcommand === undefined || subcommand === 'get-url' || subcommand === 'show') {
    return read();
  }
  if (subcommand === 'prune') {
    return write();
  }

  return deny('git remote en écriture refusé.');
};

const LS_REMOTE_FLAGS = ['--heads', '--tags', '--refs', '--quiet', '--exit-code', '--symref'];

/**
 * git ls-remote only lists refs, but `--upload-pack` runs a command and a
 * URL contacts any host: the remote must be a configured name and the
 * options a known flag.
 */
const evaluateLsRemote = (args) => {
  for (const arg of args) {
    if (arg.startsWith('-') && !LS_REMOTE_FLAGS.includes(arg) && !/^-[htq]+$/.test(arg)) {
      return deny(`git ls-remote : option refusée (${arg}).`);
    }
  }
  const [remote] = positionals(args);
  if (remote !== undefined && !/^[A-Za-z0-9][\w.-]*$/.test(remote)) {
    return deny('git ls-remote : nommer un remote configuré (origin), pas une URL ni un chemin.');
  }

  return read();
};

/** Flags a git write that may change the current branch or its upstream. */
const markBranchChange = (result) =>
  result.kind === Kind.WRITE ? { ...result, changesBranch: true } : result;

const evaluateGit = (words, ctx) => {
  const args = words.slice(1).map((w) => w.value);
  if (ctx.cwds.some((cwd) => isInNestedRepository(cwd, ctx.repoRoot))) {
    return deny('git dans un dépôt imbriqué refusé : lancer git depuis le dépôt TafTafGo.');
  }
  if (args.length === 1 && args[0] === '--version') {
    return read();
  }
  while (args[0]?.startsWith('-')) {
    if (args[0] !== '--no-pager') {
      return deny(
        `option globale de git refusée : ${args[0]} (-C, -c, --git-dir… contournent le dépôt ou la configuration).`,
      );
    }
    args.shift();
  }
  const sub = args.shift();
  if (sub === undefined) {
    return read();
  }
  // The paths read from a file or stdin escape every check below.
  if (hasLong(args, ['pathspec-from-file'])) {
    return deny('--pathspec-from-file refusé : nommer les chemins sur la ligne de commande.');
  }
  const globValues = new Set(words.filter((w) => w.glob).map((w) => w.value));
  if (GIT_READ_SUBCOMMANDS.has(sub)) {
    if (
      hasLong(args, ['output', 'open-files-in-pager']) ||
      (sub === 'grep' && hasShort(args, ['O']))
    ) {
      return deny('--output et --open-files-in-pager refusés.');
    }
    // The third parent of a stash commit holds the untracked (and ignored) files.
    if (args.some((a) => /\^3(?!\d)/.test(a))) {
      return deny('lecture du commit des fichiers non suivis d’un stash (^3) refusée.');
    }
    const stashReason = checkStashExposure(sub, args, ctx);
    if (stashReason !== null) {
      return deny(stashReason);
    }
    if (
      sub === 'grep' &&
      hasLong(args, ['no-index', 'untracked', 'no-exclude-standard', 'exclude-standard'])
    ) {
      return deny(
        'git grep hors de l’index (--no-index, --untracked) refusé : il lit les fichiers ignorés.',
      );
    }
    if (sub === 'diff') {
      return evaluateGitDiff(args, ctx);
    }

    return read();
  }
  switch (sub) {
    case 'branch':
      return markBranchChange(evaluateBranch(args));
    case 'tag':
      return evaluateTag(args);
    case 'config':
      return evaluateConfig(args);
    case 'remote':
      return evaluateRemote(args);
    case 'ls-remote':
      return evaluateLsRemote(args);
    case 'reflog':
      return args.length === 0 || args[0] === 'show' || args[0].startsWith('-')
        ? read()
        : deny('git reflog expire/delete refusé.');
    case 'stash': {
      const action = args[0] ?? 'push';
      // Untracked files include the git-ignored `.env` (with -a) and the
      // untracked harness itself: stashing them hides or exposes them.
      if (
        hasShort(args, ['u', 'a']) ||
        hasLong(args, ['include-untracked', 'all', 'only-untracked'])
      ) {
        return deny('git stash -u/-a refusé : les fichiers non suivis restent en place.');
      }
      if (action === 'list' || action === 'show') {
        return read();
      }
      if (action === 'pop' || action === 'apply') {
        return write();
      }
      if (action === 'push' || action.startsWith('-')) {
        return evaluateStashPush(action === 'push' ? args.slice(1) : args, ctx, globValues);
      }
      if (action === 'save') {
        return deny(STASH_WITHOUT_PATHS);
      }

      return deny('git stash drop/clear/branch refusé.');
    }
    case 'worktree':
      return args[0] === 'list' ? read() : deny('git worktree add/remove refusé.');
    case 'add':
      return hasShort(args, ['f', 'i', 'p', 'e']) ||
        hasLong(args, ['force', 'interactive', 'patch', 'edit'])
        ? deny('git add -f (contourne .gitignore) et les modes interactifs sont refusés.')
        : write();
    case 'commit':
      return hasShort(args, ['n']) || hasLong(args, ['amend', 'no-verify'])
        ? deny('git commit --amend et --no-verify refusés : créer un nouveau commit.')
        : write();
    case 'fetch': {
      if (hasLong(args, ['upload-pack'])) {
        return deny('--upload-pack refusé.');
      }
      const reason = checkRemoteRefspecs(args, 'fetch');

      return reason === null ? write() : deny(reason);
    }
    case 'pull': {
      if (
        !args.includes('--ff-only') ||
        hasLong(args, ['rebase', 'no-ff', 'upload-pack', 'no-verify']) ||
        hasShort(args, ['r'])
      ) {
        return deny('git pull seulement en --ff-only.');
      }
      const reason = checkRemoteRefspecs(args, 'pull');

      return reason === null ? write() : deny(reason);
    }
    case 'merge':
      return hasLong(args, ['no-verify']) ? deny('git merge --no-verify refusé.') : write();
    case 'switch':
      return hasShort(args, ['f', 'C']) ||
        hasLong(args, ['force', 'discard-changes', 'force-create'])
        ? deny('git switch -f, -C et --discard-changes refusés.')
        : write({ changesBranch: true, createdBranches: createdBranchNames(args, 'c', 'create') });
    case 'checkout': {
      const result = markBranchChange(evaluateCheckout(args, ctx));

      return result.kind === Kind.WRITE
        ? { ...result, createdBranches: createdBranchNames(args, 'b', null) }
        : result;
    }
    case 'restore':
      return evaluateRestore(args, ctx, globValues);
    case 'rm':
    case 'mv':
      return evaluateGitPaths(args, ctx, { globValues });
    case 'reset':
      return evaluateReset(args);
    case 'revert':
    case 'cherry-pick':
      return deny(
        `git ${sub} refusé : il réapplique ou annule l’historique partagé ; le proposer à l’humain.`,
      );
    case 'push':
      return evaluatePush(args, ctx);
    default:
      return deny(
        `git ${sub} refusé par le harness (réécriture d’historique, maintenance ou commande inconnue).`,
      );
  }
};

// ---------------------------------------------------------------------------
// gh
// ---------------------------------------------------------------------------

const GH_READ = {
  pr: ['view', 'list', 'checks', 'status', 'diff'],
  run: ['view', 'list', 'watch'],
  repo: ['view'],
  workflow: ['list', 'view'],
  issue: ['view', 'list'],
  release: ['list', 'view'],
};

const GH_WRITE = { pr: ['create', 'edit', 'comment', 'ready'], run: ['rerun'] };

/**
 * Splits arguments the way gh's flag library (pflag) reads them: a long
 * option takes `--name value` or `--name=value`, short options may be grouped
 * (`-iXPUT`, `-iX PUT`) and a value-taking letter consumes the rest of its
 * group or the next word. Every occurrence is returned in order: pflag keeps
 * the LAST value of a repeated option, so checking only the first one lets
 * `-X GET -X PUT` through.
 * @returns {{options: {name: string, value: string | null}[], operands: string[]}}
 */
const parsePflag = (args, { valueShorts, valueLongs }) => {
  const options = [];
  const operands = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--') {
      operands.push(...args.slice(i + 1));
      break;
    }
    if (arg.startsWith('--')) {
      const equal = arg.indexOf('=');
      const name = arg.slice(2, equal === -1 ? undefined : equal);
      if (equal !== -1) {
        options.push({ name, value: arg.slice(equal + 1) });
      } else if (valueLongs.includes(name)) {
        options.push({ name, value: args[i + 1] ?? '' });
        i += 1;
      } else {
        options.push({ name, value: null });
      }
      continue;
    }
    if (!arg.startsWith('-') || arg === '-') {
      operands.push(arg);
      continue;
    }
    for (let j = 1; j < arg.length; j += 1) {
      const letter = arg[j];
      const rest = arg.slice(j + 1);
      if (valueShorts.includes(letter) || rest.startsWith('=')) {
        // pflag reads `-X=PUT` as `-X PUT`.
        const inline = rest.startsWith('=') ? rest.slice(1) : rest;
        if (inline !== '' || rest.startsWith('=')) {
          options.push({ name: letter, value: inline });
        } else {
          options.push({ name: letter, value: args[i + 1] ?? '' });
          i += 1;
        }
        break;
      }
      options.push({ name: letter, value: null });
    }
  }

  return { options, operands };
};

/** gh api options, short letter to long name; `null` marks a long-only option. */
const GH_API_OPTIONS = {
  value: {
    X: 'method',
    H: 'header',
    q: 'jq',
    t: 'template',
    p: 'preview',
    f: 'raw-field',
    F: 'field',
  },
  valueLongOnly: ['hostname', 'input', 'cache'],
  flag: { i: 'include' },
  flagLongOnly: ['paginate', 'silent', 'slurp', 'verbose'],
};

/** Hosts a `gh api` request may reach: the GitHub API and nothing else. */
const GH_API_HOSTS = ['github.com', 'api.github.com'];

/** Headers that ask a server to treat a GET as another method. */
const METHOD_OVERRIDE_HEADER = /^\s*x-(http-)?method(-override)?\s*:/i;

const evaluateGhApi = (args) => {
  const { value, valueLongOnly, flag, flagLongOnly } = GH_API_OPTIONS;
  const { options, operands } = parsePflag(args, {
    valueShorts: Object.keys(value),
    valueLongs: [...Object.values(value), ...valueLongOnly],
  });
  const longOf = { ...value, ...flag };
  const known = [...Object.values(longOf), ...valueLongOnly, ...flagLongOnly];
  const values = (longName) =>
    options.filter((o) => (longOf[o.name] ?? o.name) === longName).map((o) => o.value ?? '');
  for (const option of options) {
    if (!known.includes(longOf[option.name] ?? option.name)) {
      return deny(`option de gh api inconnue du harness : ${option.name}`);
    }
  }
  const [endpoint] = operands;
  if (endpoint === undefined || endpoint === 'graphql' || operands.length > 1) {
    return deny('gh api graphql refusé (requête POST), un seul endpoint attendu.');
  }
  // Every occurrence counts: gh sends the last -X, a check on the first is blind.
  if (values('method').some((method) => method.toUpperCase() !== 'GET')) {
    return deny('gh api limité aux requêtes GET.');
  }
  if (['field', 'raw-field', 'input'].some((name) => values(name).length > 0)) {
    return deny('gh api avec un corps de requête refusé.');
  }
  if (values('header').some((header) => METHOD_OVERRIDE_HEADER.test(header))) {
    return deny('en-tête qui change la méthode HTTP refusé.');
  }
  if (values('hostname').some((hostname) => hostname.toLowerCase() !== 'github.com')) {
    return deny('gh api limité à github.com.');
  }
  // gh sends an endpoint holding `://` as is, whatever --hostname says.
  if (endpoint.includes('://')) {
    let url = null;
    try {
      url = new URL(endpoint);
    } catch {
      url = null;
    }
    if (url === null || url.protocol !== 'https:' || !GH_API_HOSTS.includes(url.hostname)) {
      return deny('gh api limité à github.com (URL absolue vers un autre hôte).');
    }
  }

  return read();
};

const REPOSITORY_URL = `https://github.com/${GITHUB_REPOSITORY}`.toLowerCase();

/** A URL or `owner/repo#n` argument designates a repository: only this one. */
const isForeignRepositoryArgument = (arg) => {
  const lower = arg.toLowerCase();
  if (/^[\w.-]+\/[\w.-]+#\d+$/.test(arg)) {
    return true;
  }
  if (!/^[a-z]+:\/\//.test(lower) && !lower.includes('github.com')) {
    return false;
  }

  return lower !== REPOSITORY_URL && !lower.startsWith(`${REPOSITORY_URL}/`);
};

/** Value-taking letters of `gh pr create`, `gh pr edit` and `gh pr comment`. */
const GH_PR_WRITE_VALUE_SHORTS = ['t', 'b', 'F', 'B', 'H', 'l', 'a', 'r', 'm', 'p', 'T', 'R'];
const GH_PR_WRITE_VALUE_LONGS = [
  ...['title', 'body', 'body-file', 'base', 'head', 'label', 'assignee', 'reviewer'],
  ...['milestone', 'project', 'template', 'repo', 'add-label', 'remove-label'],
  ...['add-assignee', 'remove-assignee', 'add-reviewer', 'remove-reviewer'],
  ...['add-project', 'remove-project'],
];

/**
 * Every value given to -R/--repo. pflag keeps the last one and accepts the
 * letter grouped with boolean ones (`-dR other/repo`, `-dRother/repo`), so
 * each occurrence is collected. For `gh pr create/edit/comment`, whose
 * options are all known, the words are split as pflag does: a title glued
 * to `-t` (`-tRelease`) or a body that starts with a dash (`-b -Rien`) is
 * text. Elsewhere no word is skipped as an option value and any short group
 * holding an `R` counts: a body that holds an `R` is over-blocked, a
 * repository is never missed.
 */
const repositoryValues = (args) => {
  if (args[0] === 'pr' && ['create', 'edit', 'comment'].includes(args[1])) {
    const { options } = parsePflag(args.slice(2), {
      valueShorts: GH_PR_WRITE_VALUE_SHORTS,
      valueLongs: GH_PR_WRITE_VALUE_LONGS,
    });

    return options.filter((o) => o.name === 'R' || o.name === 'repo').map((o) => o.value ?? '');
  }
  const repositories = [];
  for (const [index, arg] of args.entries()) {
    if (arg === '--') {
      break;
    }
    if (arg === '--repo') {
      repositories.push(args[index + 1] ?? '');
    } else if (arg.startsWith('--repo=')) {
      repositories.push(arg.slice('--repo='.length));
    } else if (/^-[^-]/.test(arg) && arg.includes('R')) {
      const inline = arg.slice(arg.indexOf('R') + 1);
      repositories.push(inline === '' ? (args[index + 1] ?? '') : inline.replace(/^=/, ''));
    }
  }

  return repositories;
};

/**
 * Every jq filter given to gh (`--jq`, `--jq=`, `-q`, and a short group
 * holding `q`): gh embeds a jq that reads the environment through `env` and
 * `$ENV`, and gh runs outside the sandbox.
 */
const ghJqFilters = (args) => {
  const filters = [];
  for (const [index, arg] of args.entries()) {
    if (arg === '--') {
      break;
    }
    if (arg === '--jq') {
      filters.push(args[index + 1] ?? '');
    } else if (arg.startsWith('--jq=')) {
      filters.push(arg.slice('--jq='.length));
    } else if (/^-[^-]/.test(arg) && arg.includes('q')) {
      const inline = arg.slice(arg.indexOf('q') + 1).replace(/^=/, '');
      filters.push(inline === '' ? (args[index + 1] ?? '') : inline);
    }
  }

  return filters;
};

/** gh options whose value is free text (a title, a body…), not a target. */
const GH_VALUE_OPTIONS = [
  ...['-b', '--body', '-t', '--title', '-F', '--body-file', '-B', '--base', '-H', '--head'],
  ...['-l', '--label', '-a', '--assignee', '-r', '--reviewer', '-m', '--milestone'],
  ...['-q', '--jq', '-T', '--template', '--json', '-R', '--repo', '-L', '--limit'],
];

const evaluateGh = (words) => {
  const args = words.slice(1).map((w) => w.value);
  if (args.length === 1 && args[0] === '--version') {
    return read();
  }
  if (
    repositoryValues(args).some((repo) => repo.toLowerCase() !== GITHUB_REPOSITORY.toLowerCase())
  ) {
    return deny(`gh limité au dépôt ${GITHUB_REPOSITORY}.`);
  }
  if (ghJqFilters(args).some((filter) => mayReadEnvironment(filter) || JQ_MODULES.test(filter))) {
    return deny('gh --jq : env, $ENV et les modules jq sont refusés (environnement et fichiers).');
  }
  if (args[0] !== 'api' && positionals(args, GH_VALUE_OPTIONS).some(isForeignRepositoryArgument)) {
    return deny(`gh limité au dépôt ${GITHUB_REPOSITORY} (URL ou référence d’un autre dépôt).`);
  }
  const [group, action] = args;
  if (group === 'api') {
    return evaluateGhApi(args.slice(1));
  }
  if (group === 'auth') {
    return action === 'status' && !hasShort(args, ['t']) && !hasLong(args, ['show-token'])
      ? read()
      : deny('gh auth : seul « gh auth status » (sans le jeton) est admis.');
  }
  if (hasLong(args, ['web']) || hasShort(args.slice(2), ['w'])) {
    return deny('gh --web refusé.');
  }
  if (GH_READ[group]?.includes(action)) {
    return read();
  }
  if (GH_WRITE[group]?.includes(action)) {
    return write();
  }

  return deny(
    `gh ${group ?? ''} ${action ?? ''} refusé (fusion, fermeture, secrets et réglages restent à l’humain).`,
  );
};

// ---------------------------------------------------------------------------
// npm / npx
// ---------------------------------------------------------------------------

/** True for a bare `--version` (or `-v`) query, which runs nothing else. */
const isVersionQuery = (args) => args.length === 1 && ['--version', '-v'].includes(args[0]);

const checkNpmFlags = (args) => {
  const { options } = splitDashDash(args);

  // `-s`/`--silent` only lowers npm's own log level, wherever it stands.
  return options.some((a) => a.startsWith('-') && a !== '-s' && a !== '--silent')
    ? 'option npm refusée avant « -- » (elle modifierait la configuration npm).'
    : null;
};

/**
 * npm hands the script every argument it does not consume itself, after
 * `--` or not: they are checked as arguments of the script's tool, and the
 * stronger of the two kinds wins.
 */
const withPassthrough = (scriptResult, script, args, ctx) => {
  const { options, rest } = splitDashDash(args);
  const result = evaluateNpmPassthrough(script, [...positionals(options), ...rest], ctx);
  if (result === null) {
    return scriptResult;
  }
  if (result.deny !== undefined) {
    return result;
  }

  return result.kind === Kind.WRITE ? write() : scriptResult;
};

const evaluateNpm = (words, ctx, segmentCount) => {
  const args = words.slice(1).map((w) => w.value);
  while (args[0] === '-s' || args[0] === '--silent') {
    args.shift();
  }
  if (isVersionQuery(args)) {
    return read();
  }
  const first = args.shift();
  // `npm start` is a shorthand for `npm run start`.
  if (first === 'start') {
    args.unshift('start');
  }
  const sub = first === 'start' ? 'run' : first;
  if (sub === 'run' || sub === 'run-script') {
    const script = args.shift();
    if (script === undefined) {
      return read();
    }
    if (HUMAN_ONLY_NPM_SCRIPTS.includes(script)) {
      return deny(`npm run ${script} est réservé à un humain, dans son terminal.`);
    }
    if (script === 'harness:lock') {
      return args.length === 0 && segmentCount === 1
        ? { kind: Kind.LOCK }
        : deny('npm run harness:lock doit être lancé seul, sans argument.');
    }
    if (!ctx.scripts.includes(script)) {
      return deny(`script npm inconnu : ${script}`);
    }
    const reason = checkNpmFlags(args);
    if (reason !== null) {
      return deny(reason);
    }
    const scriptResult = READ_NPM_SCRIPTS.includes(script) ? read() : write();

    return withPassthrough(scriptResult, script, args, ctx);
  }
  if (sub === 'test' || sub === 't' || sub === 'tst') {
    const reason = checkNpmFlags(args);

    return reason === null ? withPassthrough(read(), 'test', args, ctx) : deny(reason);
  }
  if (sub === 'ci') {
    return args.length === 0 ? write() : deny('npm ci sans option.');
  }
  if (['ls', 'list', 'view', 'info', 'outdated', 'explain', 'why'].includes(sub)) {
    return read();
  }
  if (sub === 'audit') {
    return args.includes('fix')
      ? deny('npm audit fix modifie les dépendances : le proposer à l’humain.')
      : read();
  }

  return deny(
    `npm ${sub ?? ''} refusé (install, update, publish, exec… : proposer le changement à l’humain).`,
  );
};

/** Options that point the Supabase CLI at a remote project or another working directory. */
const SUPABASE_REMOTE_OPTIONS = ['linked', 'db-url', 'project-ref', 'project-id', 'workdir', 'all'];

/** A name the CLI turns into a file under supabase/ (no separator, no `..`). */
const SUPABASE_NAME = /^[a-z0-9][a-z0-9_-]*$/i;

/** Values of `-f`/`--file` (separate, inline or attached). */
const supabaseFileValues = (args) => {
  const values = [];
  for (const [index, arg] of args.entries()) {
    const name = longName(arg);
    if (name !== null && name.length >= 2 && 'file'.startsWith(name)) {
      const equal = arg.indexOf('=');
      values.push(equal === -1 ? (args[index + 1] ?? '') : arg.slice(equal + 1));
    } else if (/^-[^-]/.test(arg) && arg.includes('f')) {
      const attached = arg.slice(arg.indexOf('f') + 1).replace(/^=/, '');
      values.push(attached === '' ? (args[index + 1] ?? '') : attached);
    }
  }

  return values;
};

/** Accepts a command whose first operand is a bare name (`functions new <name>`). */
const supabaseNamed = (rest) =>
  rest[0] !== undefined && SUPABASE_NAME.test(rest[0])
    ? write()
    : deny('Supabase : nom simple attendu (lettres, chiffres, - et _), sans chemin.');

/**
 * Local Supabase commands, by command path. Each receives the words after
 * the path and the context.
 */
const SUPABASE_COMMANDS = {
  status: () => read(),
  start: () => write(),
  stop: (rest) =>
    hasLong(rest, ['no-backup'])
      ? deny('supabase stop --no-backup détruit les volumes Docker : le laisser à l’humain.')
      : write(),
  init: () => deny('supabase init refusé : le projet est déjà initialisé.'),
  'test db': () => read(),
  'test new': supabaseNamed,
  'db lint': () => read(),
  'db reset': () => write(),
  // `-f <name>` writes supabase/migrations/<timestamp>_<name>.sql.
  'db diff': (rest) => {
    const files = supabaseFileValues(rest);
    if (files.length === 0) {
      return read();
    }

    return files.every((value) => SUPABASE_NAME.test(value))
      ? write()
      : deny('supabase db diff -f : nom de migration simple attendu, sans chemin.');
  },
  'db dump': (rest, ctx) => {
    if (!rest.includes('--local')) {
      return deny('supabase db dump : --local seulement.');
    }
    const files = supabaseFileValues(rest);
    for (const value of files) {
      const reason = checkWriteTarget(value, false, ctx);
      if (reason !== null) {
        return deny(reason);
      }
    }

    return files.length > 0 ? write() : read();
  },
  'migration new': () => write(),
  'migration list': (rest) =>
    rest.includes('--local') ? read() : deny('supabase migration list : --local seulement.'),
  'migration up': (rest) =>
    rest.includes('--local') ? write() : deny('supabase migration up : --local seulement.'),
  'gen types': (rest) =>
    rest.includes('--local') ? read() : deny('supabase gen types : --local seulement.'),
  'functions new': supabaseNamed,
  // The local runtime of the Edge Functions: an explicit env file is a secret.
  'functions serve': (rest) =>
    hasLong(rest, ['env-file'])
      ? deny('supabase functions serve --env-file refusé : fichier de secrets.')
      : write(),
};

/**
 * The CLI skips the values of its global options (`--profile`,
 * `--network-id`…) to find the command, so an option placed before the
 * command words could hide one (`--network-id status db push`): the command
 * path must come first, as bare words.
 */
const evaluateSupabase = (args, ctx) => {
  if (args.length === 1 && ['--version', '--help', '-h'].includes(args[0])) {
    return read();
  }
  // `<command path> --help`: the CLI prints the help and runs nothing.
  if (
    args.length > 1 &&
    ['--help', '-h'].includes(args.at(-1)) &&
    args.slice(0, -1).every((arg) => /^[a-z][a-z-]*$/.test(arg))
  ) {
    return read();
  }
  if (hasLong(args, SUPABASE_REMOTE_OPTIONS)) {
    return deny('Supabase : seule la base locale est accessible à l’agent.');
  }
  const [first = '', second = ''] = args;
  if (first.startsWith('-') || first === '') {
    return deny('Supabase : la commande vient en premier, les options après elle.');
  }
  if (Object.hasOwn(SUPABASE_COMMANDS, first)) {
    return SUPABASE_COMMANDS[first](args.slice(1), ctx);
  }
  const key = `${first} ${second}`;
  if (Object.hasOwn(SUPABASE_COMMANDS, key)) {
    return SUPABASE_COMMANDS[key](args.slice(2), ctx);
  }

  return deny(
    `supabase ${key.trim()} refusé : seules les commandes locales sont admises (link, push, secrets, déploiement : réservés à l’humain ou à la CI).`,
  );
};

// ---------------------------------------------------------------------------
// Project tools: option allowlists
// ---------------------------------------------------------------------------

const OptionType = { FLAG: 'flag', VALUE: 'value', OPTIONAL: 'optional' };

/** Canonical option name: jest accepts camelCase and kebab-case, tsc any case. */
const canonicalOption = (name) => name.replace(/-/g, '').toLowerCase();

const BOOLEAN_WORD = /^(true|false)$/i;

/**
 * Builds a tool spec from `[longName, shortLetter | null, type, validator?]`
 * entries. A validator receives the value and the context and returns a
 * deny reason or null.
 */
const toolSpec = (entries, { singleDashLong = false } = {}) => {
  const long = new Map();
  const short = new Map();
  for (const [name, letter, type, validate] of entries) {
    const option = { name: canonicalOption(name), type, validate };
    long.set(option.name, option);
    if (letter !== null) {
      short.set(letter, option);
    }
  }

  return { long, short, singleDashLong };
};

/**
 * Parses tool arguments against an allowlist: an unknown option, a flag
 * given a value other than true/false, or a lone `true`/`false` (which a
 * boolean option consumes, as in `--noEmit false`) is refused.
 * Returns `{ reason }` or `{ options: Map<name, (string | null)[]>, operands }`.
 */
const parseToolArgs = (args, spec, ctx) => {
  const options = new Map();
  const operands = [];
  const add = (option, value) => {
    const reason = value !== null && option.validate ? option.validate(value, ctx) : null;
    options.set(option.name, [...(options.get(option.name) ?? []), value]);

    return reason;
  };
  let isEndOfOptions = false;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (isEndOfOptions || arg === '-' || !arg.startsWith('-')) {
      if (BOOLEAN_WORD.test(arg)) {
        return { reason: `valeur booléenne isolée refusée : ${arg}` };
      }
      operands.push(arg);
      continue;
    }
    if (arg === '--') {
      isEndOfOptions = true;
      continue;
    }
    const isLong = arg.startsWith('--') || (spec.singleDashLong && arg.length > 2);
    if (isLong) {
      const body = arg.replace(/^--?/, '');
      const equal = body.indexOf('=');
      const option = spec.long.get(canonicalOption(equal === -1 ? body : body.slice(0, equal)));
      if (option === undefined) {
        return { reason: `option refusée : ${arg}` };
      }
      const inline = equal === -1 ? null : body.slice(equal + 1);
      if (option.type === OptionType.FLAG) {
        if (inline !== null && !BOOLEAN_WORD.test(inline)) {
          return { reason: `option sans valeur : ${arg}` };
        }
        // `--noEmit=false` turns the flag off: it must not count as given.
        if (inline !== null && /^false$/i.test(inline)) {
          options.delete(option.name);
          continue;
        }
        add(option, null);
        continue;
      }
      const next = args[i + 1];
      const isNextValue =
        next !== undefined && (option.type === OptionType.VALUE || !next.startsWith('-'));
      if (inline === null && option.type === OptionType.VALUE && next === undefined) {
        return { reason: `valeur manquante : ${arg}` };
      }
      const value = inline ?? (isNextValue ? next : null);
      if (inline === null && isNextValue) {
        i += 1;
      }
      const reason = add(option, value);
      if (reason !== null) {
        return { reason };
      }
      continue;
    }
    const letters = arg.slice(1);
    for (let k = 0; k < letters.length; k += 1) {
      const option = spec.short.get(letters[k]);
      if (option === undefined) {
        return { reason: `option refusée : -${letters[k]}` };
      }
      if (option.type === OptionType.FLAG) {
        add(option, null);
        continue;
      }
      const attached = letters.slice(k + 1).replace(/^=/, '');
      const next = args[i + 1];
      let value = null;
      if (attached !== '') {
        value = attached;
      } else if (
        next !== undefined &&
        (option.type === OptionType.VALUE || !next.startsWith('-'))
      ) {
        value = next;
        i += 1;
      } else if (option.type === OptionType.VALUE) {
        return { reason: `valeur manquante : ${arg}` };
      }
      const reason = add(option, value);
      if (reason !== null) {
        return { reason };
      }
      break;
    }
  }

  return { options, operands };
};

const MAX_BRACE_EXPANSIONS = 64;
const MAX_BRACES = 8;

/** Index of the `}` closing the `{` at `open`, or -1; a backslash escapes the next character. */
const findBraceEnd = (value, open) => {
  let depth = 0;
  for (let i = open; i < value.length; i += 1) {
    if (value[i] === '\\') {
      i += 1;
    } else if (value[i] === '{') {
      depth += 1;
    } else if (value[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        return i;
      }
    }
  }

  return -1;
};

/** Parts of a brace body split on its top-level commas. */
const splitBraceBody = (body) => {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i += 1) {
    if (body[i] === '\\') {
      i += 1;
    } else if (body[i] === '{') {
      depth += 1;
    } else if (body[i] === '}') {
      depth -= 1;
    } else if (body[i] === ',' && depth === 0) {
      parts.push(body.slice(start, i));
      start = i + 1;
    }
  }

  return [...parts, body.slice(start)];
};

/** True when a brace part may be a range (`{a..c}`, `{-..0}`), whose letters can spell `/` or `.`. */
const mayBeBraceRange = (part) =>
  part.split('/').some((segment) => segment.includes('..') && segment !== '..');

/**
 * Every pattern a tool that expands braces itself (prettier and eslint, via
 * fast-glob and micromatch) may derive from `value`: `{..,x}/Other/*.ts`
 * reaches `../Other`. A brace without a comma counts both literally and
 * stripped. Null when the pattern may hold a range or expands too much.
 */
const expandBraces = (value) => {
  // Bounds the recursion before it multiplies: each brace may double the patterns.
  if ((value.match(/\{/g) ?? []).length > MAX_BRACES) {
    return null;
  }
  const open = [...value].findIndex((c, i) => c === '{' && value[i - 1] !== '\\');
  const close = open === -1 ? -1 : findBraceEnd(value, open);
  if (close === -1) {
    return [value];
  }
  const prefix = value.slice(0, open);
  const body = value.slice(open + 1, close);
  const suffix = value.slice(close + 1);
  const parts = splitBraceBody(body);
  if (parts.some(mayBeBraceRange)) {
    return null;
  }
  const expansions = [];
  const branches =
    parts.length > 1
      ? parts.map((part) => `${prefix}${part}${suffix}`)
      : [`${prefix}${body}${suffix}`];
  for (const branch of branches) {
    const expanded = expandBraces(branch);
    if (expanded === null) {
      return null;
    }
    expansions.push(...expanded);
  }
  if (parts.length === 1) {
    // Kept literally: the braces stay, the text around them still expands.
    const inner = expandBraces(body);
    const after = expandBraces(suffix);
    if (inner === null || after === null) {
      return null;
    }
    for (const innerValue of inner) {
      expansions.push(...after.map((afterValue) => `${prefix}{${innerValue}}${afterValue}`));
    }
  }

  return expansions.length > MAX_BRACE_EXPANSIONS ? null : [...new Set(expansions)];
};

/** Every resolution of `value` (from each cwd, links followed) stays inside the repository. */
const checkInsideRepo = (value, ctx) => {
  const patterns = expandBraces(value);
  if (patterns === null) {
    return `motif à accolades ambigu (intervalle ou trop d’alternatives) : ${value}`;
  }
  for (const pattern of patterns) {
    for (const cwd of ctx.cwds) {
      const lexical = resolvePath(pattern, cwd);
      for (const target of [lexical, realResolve(lexical), realResolveWord(pattern, cwd)]) {
        if (!isInside(target, ctx.repoRoot)) {
          return `chemin hors du dépôt refusé : ${value}`;
        }
      }
    }
  }

  return null;
};

/** Paths a tool rewrites in place: inside the repository, never a protected path. */
const checkRewrittenPaths = (values, ctx) => {
  for (const value of values) {
    const outside = checkInsideRepo(value, ctx);
    if (outside !== null) {
      return outside;
    }
    // checkInsideRepo has refused the values whose braces do not expand.
    for (const pattern of expandBraces(value) ?? []) {
      for (const cwd of ctx.cwds) {
        const target = resolvePath(pattern, cwd);
        // The root is admitted (`prettier --write .`): the tools' ignore files apply there.
        if (!isInside(ctx.repoRoot, target) && mayMatchProtected(target, ctx.repoRoot)) {
          return `chemin protégé par le harness (modifiable par un humain seulement) : ${value}`;
        }
      }
    }
  }

  return null;
};

const checkAllInsideRepo = (values, ctx) => {
  for (const value of values) {
    const reason = checkInsideRepo(value, ctx);
    if (reason !== null) {
      return reason;
    }
  }

  return null;
};

const matching = (pattern, label) => (value) =>
  pattern.test(value) ? null : `valeur refusée pour ${label} : ${value}`;

const isRepoFile = (fileName) => (value, ctx) => {
  const expected = `${ctx.repoRoot}${path.sep}${fileName}`.toLowerCase();
  for (const cwd of ctx.cwds) {
    if (
      realResolve(resolvePath(value, cwd)).toLowerCase() !== realResolve(expected).toLowerCase()
    ) {
      return `seul ${fileName} du dépôt est admis : ${value}`;
    }
  }

  return null;
};

const { FLAG, VALUE, OPTIONAL } = OptionType;

const TSC_SPEC = toolSpec(
  [
    ['noEmit', null, FLAG],
    ['pretty', null, FLAG],
    ['skipLibCheck', null, FLAG],
    ['listFiles', null, FLAG],
    ['listFilesOnly', null, FLAG],
    ['listEmittedFiles', null, FLAG],
    ['explainFiles', null, FLAG],
    ['diagnostics', null, FLAG],
    ['extendedDiagnostics', null, FLAG],
    ['traceResolution', null, FLAG],
    ['noErrorTruncation', null, FLAG],
    ['showConfig', null, FLAG],
    ['version', 'v', FLAG],
    ['help', 'h', FLAG],
    ['all', null, FLAG],
    ['project', 'p', VALUE, checkInsideRepo],
  ],
  { singleDashLong: true },
);

/** tsc options that print information and compile nothing. */
const TSC_INFO_OPTIONS = ['version', 'help', 'all', 'showconfig'];

/**
 * tsc takes `--pretty false` as two words: glue a separate `true`/`false`
 * to the boolean option before it, so the parser sees `--pretty=false`.
 */
const normalizeTscBooleans = (args) => {
  const normalized = [];
  for (const [index, arg] of args.entries()) {
    const previous = normalized.at(-1);
    if (
      ['true', 'false'].includes(arg) &&
      index > 0 &&
      previous === args[index - 1] &&
      /^--?[A-Za-z]+$/.test(previous) &&
      TSC_BOOLEAN_OPTIONS.includes(canonicalOption(previous.replace(/^-+/, '')))
    ) {
      normalized[normalized.length - 1] = `${previous}=${arg}`;
      continue;
    }
    normalized.push(arg);
  }

  return normalized;
};

/** tsc boolean options that accept a separate `true`/`false` value. */
const TSC_BOOLEAN_OPTIONS = ['pretty', 'noemit', 'skiplibcheck', 'noerrortruncation'];

const JEST_SPEC = toolSpec([
  ['noCoverage', null, FLAG],
  ['watchAll', null, FLAG],
  ['clearCache', null, FLAG],
  [
    'coverageReporters',
    null,
    VALUE,
    matching(
      /^(text|text-summary|lcov|lcovonly|json|json-summary|html|clover|cobertura)$/,
      '--coverageReporters',
    ),
  ],
  ['selectProjects', null, VALUE],
  ['runTestsByPath', null, FLAG],
  ['testPathIgnorePatterns', null, VALUE],
  ['coverage', null, FLAG],
  ['ci', null, FLAG],
  ['runInBand', 'i', FLAG],
  ['verbose', null, FLAG],
  ['silent', null, FLAG],
  ['bail', 'b', OPTIONAL, matching(/^\d+$/, '--bail')],
  ['onlyChanged', 'o', FLAG],
  ['onlyFailures', 'f', FLAG],
  ['lastCommit', null, FLAG],
  ['changedSince', null, VALUE],
  ['passWithNoTests', null, FLAG],
  ['listTests', null, FLAG],
  ['detectOpenHandles', null, FLAG],
  ['forceExit', null, FLAG],
  ['json', null, FLAG],
  ['noStackTrace', null, FLAG],
  ['colors', null, FLAG],
  ['testNamePattern', 't', VALUE],
  ['testPathPattern', null, VALUE],
  ['testPathPatterns', null, VALUE],
  ['maxWorkers', 'w', VALUE, matching(/^\d+%?$/, '--maxWorkers')],
  ['testTimeout', null, VALUE, matching(/^\d+$/, '--testTimeout')],
  ['updateSnapshot', 'u', FLAG],
  ['logHeapUsage', null, FLAG],
  ['noCache', null, FLAG],
  ['findRelatedTests', null, FLAG],
  ['collectCoverageFrom', null, VALUE],
  ['shard', null, VALUE, matching(/^\d+\/\d+$/, '--shard')],
  ['randomize', null, FLAG],
  ['seed', null, VALUE, matching(/^-?\d+$/, '--seed')],
  ['errorOnDeprecated', null, FLAG],
  ['showConfig', null, FLAG],
  ['debug', null, FLAG],
  ['expand', 'e', FLAG],
  ['version', null, FLAG],
  ['help', 'h', FLAG],
]);

const ESLINT_FORMATS = /^(stylish|json|json-with-metadata|html)$/;

const ESLINT_SPEC = toolSpec([
  ['fix', null, FLAG],
  ['fix-dry-run', null, FLAG],
  ['quiet', null, FLAG],
  ['max-warnings', null, VALUE, matching(/^-?\d+$/, '--max-warnings')],
  ['format', 'f', VALUE, matching(ESLINT_FORMATS, '--format (formateurs intégrés seulement)')],
  ['cache', null, FLAG],
  ['cache-strategy', null, VALUE, matching(/^(metadata|content)$/, '--cache-strategy')],
  ['debug', null, FLAG],
  ['print-config', null, VALUE, checkInsideRepo],
  ['no-warn-ignored', null, FLAG],
  ['report-unused-disable-directives', null, FLAG],
  [
    'report-unused-disable-directives-severity',
    null,
    VALUE,
    matching(/^(off|warn|error|0|1|2)$/, '--report-unused-disable-directives-severity'),
  ],
  ['no-inline-config', null, FLAG],
  ['color', null, FLAG],
  ['no-color', null, FLAG],
  ['stats', null, FLAG],
  ['no-error-on-unmatched-pattern', null, FLAG],
  ['pass-on-no-patterns', null, FLAG],
  ['ignore-pattern', null, VALUE],
  ['version', 'v', FLAG],
  ['help', 'h', FLAG],
]);

const PRETTIER_SPEC = toolSpec([
  ['check', 'c', FLAG],
  ['list-different', 'l', FLAG],
  ['write', 'w', FLAG],
  ['log-level', null, VALUE, matching(/^(silent|error|warn|log|debug)$/, '--log-level')],
  ['color', null, FLAG],
  ['no-color', null, FLAG],
  ['ignore-unknown', 'u', FLAG],
  ['no-error-on-unmatched-pattern', null, FLAG],
  ['cache', null, FLAG],
  ['cache-strategy', null, VALUE, matching(/^(metadata|content)$/, '--cache-strategy')],
  ['version', 'v', FLAG],
  ['help', 'h', FLAG],
]);

const DEPCRUISE_CONFIG = '.dependency-cruiser.cjs';

// Without a value, `--config` and `--validate` search .dependency-cruiser.json
// and .js before .cjs: the value is required, so only the protected file passes.
const DEPCRUISE_SPEC = toolSpec([
  ['config', 'c', VALUE, isRepoFile(DEPCRUISE_CONFIG)],
  ['validate', 'v', VALUE, isRepoFile(DEPCRUISE_CONFIG)],
  // `plugin:<module>` reporters load code: only the built-in names pass.
  ['output-type', 'T', VALUE, matching(/^[a-z-]+$/, '--output-type')],
  ['output-to', 'f', VALUE],
  ['no-cache', null, FLAG],
  ['progress', null, OPTIONAL, matching(/^[a-z-]+$/, '--progress')],
  ['include-only', 'I', VALUE],
  ['exclude', 'x', VALUE],
  ['do-not-follow', 'X', VALUE],
  ['focus', null, VALUE],
  ['focus-depth', null, VALUE, matching(/^\d+$/, '--focus-depth')],
  ['reaches', null, VALUE],
  ['highlight', null, VALUE],
  ['collapse', null, VALUE],
  ['metrics', null, FLAG],
  ['info', null, FLAG],
  ['max-depth', 'd', VALUE, matching(/^\d+$/, '--max-depth')],
  ['prefix', null, VALUE],
  ['version', 'V', FLAG],
  ['help', 'h', FLAG],
]);

/** A git revision for commitlint's range: never an option git log would read as one. */
const checkRevision = matching(/^[^-]/, 'une révision');

/**
 * commitlint options that only select the commits or the output: --config,
 * --extends, --parser-preset, --plugins and --format load modules, --cwd
 * moves the configuration lookup, --env reads a variable, --git-log-args
 * passes options to git.
 */
const COMMITLINT_SPEC = toolSpec([
  ['edit', 'e', OPTIONAL, checkInsideRepo],
  ['from', 'f', VALUE, checkRevision],
  ['to', 't', VALUE, checkRevision],
  ['from-last-tag', null, FLAG],
  ['last', 'l', FLAG],
  ['color', 'c', FLAG],
  ['quiet', 'q', FLAG],
  ['strict', 's', FLAG],
  ['verbose', 'V', FLAG],
  ['print-config', null, OPTIONAL, matching(/^(text|json)$/, '--print-config')],
  ['version', 'v', FLAG],
  ['help', 'h', FLAG],
]);

/** `expo export` empties its output directory first: only `dist` or the agent's scratch. */
const checkExpoOutputDir = (value, ctx) => {
  for (const cwd of ctx.cwds) {
    const target = realResolve(resolvePath(value, cwd));
    const isDist = isInside(target, `${ctx.repoRoot}${path.sep}dist`);
    if (!isDist && !isAgentScratchPath(target)) {
      return `expo export : dossier de sortie limité à dist/ ou au scratch : ${value}`;
    }
  }

  return null;
};

const EXPO_SPECS = {
  config: toolSpec([
    ['type', 't', VALUE, matching(/^(public|prebuild|introspect)$/, '--type')],
    ['json', null, FLAG],
    ['full', null, FLAG],
  ]),
  export: toolSpec([
    ['platform', 'p', VALUE, matching(/^(ios|android|web|all)$/, '--platform')],
    ['output-dir', null, VALUE, checkExpoOutputDir],
    ['dev', null, FLAG],
    ['clear', 'c', FLAG],
    ['no-minify', null, FLAG],
    ['no-bytecode', null, FLAG],
    ['dump-assetmap', null, FLAG],
    ['source-maps', null, FLAG],
    ['max-workers', null, VALUE, matching(/^\d+$/, '--max-workers')],
    ['no-ssg', null, FLAG],
    ['api-only', null, FLAG],
  ]),
  start: toolSpec([
    ['port', 'p', VALUE, matching(/^\d+$/, '--port')],
    ['clear', 'c', FLAG],
    ['dev-client', null, FLAG],
    ['go', null, FLAG],
    ['ios', 'i', FLAG],
    ['android', 'a', FLAG],
    ['web', 'w', FLAG],
    ['lan', null, FLAG],
    ['localhost', null, FLAG],
    ['offline', null, FLAG],
    ['max-workers', null, VALUE, matching(/^\d+$/, '--max-workers')],
    ['no-dev', null, FLAG],
    ['minify', null, FLAG],
  ]),
  install: toolSpec([['check', null, FLAG]]),
};

/** Runs the parser and turns its outcome into a policy result. */
const withParsed = (args, spec, ctx, decide) => {
  const parsed = parseToolArgs(args, spec, ctx);
  if (parsed.reason !== undefined) {
    return deny(parsed.reason);
  }

  return decide(parsed);
};

const NPX_BINARIES = {
  tsc: (args, ctx) =>
    withParsed(normalizeTscBooleans(args), TSC_SPEC, ctx, ({ options, operands }) => {
      const isInformational = TSC_INFO_OPTIONS.some((option) => options.has(option));
      if (!options.has('noemit') && !isInformational) {
        return deny('tsc sans --noEmit refusé : le typecheck n’écrit rien.');
      }
      // tsc reads `@file` as a response file: options that escape the allowlist.
      if (operands.some((operand) => operand.startsWith('@'))) {
        return deny(
          'tsc @fichier refusé : un fichier de réponse injecte des options non vérifiées.',
        );
      }
      const reason = checkAllInsideRepo(operands, ctx);

      return reason === null ? read() : deny(reason);
    }),
  eslint: (args, ctx) =>
    withParsed(args, ESLINT_SPEC, ctx, ({ options, operands }) => {
      const isFix = options.has('fix');
      const reason = isFix ? checkRewrittenPaths(operands, ctx) : checkAllInsideRepo(operands, ctx);
      if (reason !== null) {
        return deny(reason);
      }

      return isFix ? write() : read();
    }),
  prettier: (args, ctx) =>
    withParsed(args, PRETTIER_SPEC, ctx, ({ options, operands }) => {
      const isWrite = options.has('write');
      const reason = isWrite
        ? checkRewrittenPaths(operands, ctx)
        : checkAllInsideRepo(operands, ctx);
      if (reason !== null) {
        return deny(reason);
      }

      return isWrite ? write() : read();
    }),
  jest: (args, ctx) =>
    withParsed(args, JEST_SPEC, ctx, ({ options }) =>
      options.has('updatesnapshot') ? write() : read(),
    ),
  depcruise: (args, ctx) =>
    withParsed(args, DEPCRUISE_SPEC, ctx, ({ options, operands }) => {
      const reason = checkAllInsideRepo(operands, ctx);
      if (reason !== null) {
        return deny(reason);
      }
      const outputs = (options.get('outputto') ?? []).filter((value) => value !== '-');
      for (const output of outputs) {
        const outputReason = checkWriteTarget(output, false, ctx);
        if (outputReason !== null) {
          return deny(outputReason);
        }
      }

      return outputs.length > 0 ? write() : read();
    }),
  commitlint: (args, ctx) =>
    withParsed(args, COMMITLINT_SPEC, ctx, ({ operands }) =>
      operands.length > 0
        ? deny('commitlint lit le message sur l’entrée standard ou par --edit, sans opérande.')
        : read(),
    ),
  expo: (args, ctx) => {
    const [sub, ...rest] = args;
    const spec = EXPO_SPECS[sub ?? ''];
    if (spec === undefined) {
      return deny(
        `expo ${sub ?? ''} refusé (install, prebuild, run, login : à proposer à l’humain).`,
      );
    }

    return withParsed(rest, spec, ctx, ({ options, operands }) => {
      if (operands.length > 0) {
        return deny('expo : pas de chemin de projet, le dépôt seulement.');
      }
      if (sub === 'install') {
        return options.has('check') ? read() : deny('expo install limité à --check.');
      }

      return sub === 'config' ? read() : write();
    });
  },
  'supabase@3.6.0': evaluateSupabase,
};

/** Tools that read their configuration from the current directory upwards. */
const ROOT_ONLY_BINARIES = ['tsc', 'eslint', 'prettier', 'jest', 'depcruise', 'expo'];

/** The project tool each npm script runs, with its own arguments. */
const NPM_SCRIPT_TOOLS = {
  typecheck: ['tsc', ['--noEmit']],
  lint: ['eslint', ['.', '--max-warnings', '0']],
  format: ['prettier', ['--write', '.']],
  'format:check': ['prettier', ['--check', '.']],
  'check:arch': [
    'depcruise',
    ['src', 'tests', 'App.tsx', 'index.ts', '--config', DEPCRUISE_CONFIG],
  ],
  test: ['jest', []],
  'test:coverage': ['jest', ['--coverage']],
};

/**
 * Checks the arguments npm passes on to a script: they go to the tool the
 * script runs, from the package root, and pass through the same allowlist.
 */
const evaluateNpmPassthrough = (script, passthrough, ctx) => {
  if (passthrough.length === 0) {
    return null;
  }
  const tool = NPM_SCRIPT_TOOLS[script];
  if (tool === undefined) {
    return deny(`arguments transmis au script ${script} refusés.`);
  }
  const [binary, baseArgs] = tool;

  return NPX_BINARIES[binary]([...baseArgs, ...passthrough], { ...ctx, cwds: [ctx.repoRoot] });
};

const evaluateNpx = (words, ctx) => {
  const args = words.slice(1).map((w) => w.value);
  while (args[0] === '--no-install' || args[0] === '--no') {
    args.shift();
  }
  const binary = args.shift();
  if (binary === undefined || binary.startsWith('-')) {
    return deny('npx : option refusée (--yes, -p, -c…).');
  }
  const evaluate = NPX_BINARIES[binary];
  if (evaluate === undefined) {
    return deny(`npx ${binary} refusé : binaires admis ${Object.keys(NPX_BINARIES).join(', ')}.`);
  }
  if (ROOT_ONLY_BINARIES.includes(binary) && ctx.cwds.some((cwd) => !isInside(ctx.repoRoot, cwd))) {
    return deny(`npx ${binary} se lance depuis la racine du dépôt (sa configuration y est lue).`);
  }

  return evaluate(args, ctx);
};

// ---------------------------------------------------------------------------
// Segments and command lines
// ---------------------------------------------------------------------------

const DEV_NULL_REDIRECTS = ['>', '>>', '&>', '&>>'];

/**
 * True for a generator whose standard output is a project file too large to
 * pass through the Write tool: `npx supabase gen types … > src/types/db.ts`.
 */
const isFileGenerator = (words) => {
  const values = words.map((word) => word.value);

  return (
    values[0] === 'npx' &&
    values[1] === 'supabase@3.6.0' &&
    values.slice(2, 4).join(' ') === 'gen types'
  );
};

/**
 * Checks the redirections of a segment. Returns `{ reason }` when one is
 * refused, or `{ isWrite }`: only a file generator may send its standard
 * output to a file, under the same checks as any other write.
 */
const checkRedirects = (redirects, ctx, { isFileOutputAllowed }) => {
  let isWrite = false;
  for (const redirect of redirects) {
    if (redirect.op === '>&') {
      continue;
    }
    if (redirect.op === '<') {
      const reason = checkSecretWords([{ value: redirect.target, glob: redirect.glob }], ctx.cwds);
      if (reason !== null) {
        return { reason };
      }
      continue;
    }
    if (DEV_NULL_REDIRECTS.includes(redirect.op) && redirect.target === '/dev/null') {
      continue;
    }
    if (isFileOutputAllowed && ['>', '>>'].includes(redirect.op) && redirect.fd === '1') {
      const reason = redirect.glob
        ? `redirection vers un motif refusée : ${redirect.target}`
        : checkWriteTarget(redirect.target, false, ctx);
      if (reason !== null) {
        return { reason };
      }
      isWrite = true;
      continue;
    }

    return { reason: 'redirection vers un fichier refusée : utiliser l’outil Write.' };
  }

  return { isWrite };
};

const evaluateSegment = (segment, ctx, segmentCount) => {
  const redirects = checkRedirects(segment.redirects, ctx, {
    isFileOutputAllowed: isFileGenerator(segment.words),
  });
  if (redirects.reason !== undefined) {
    return deny(redirects.reason);
  }
  const result = evaluateCommand(segment, ctx, segmentCount);

  return redirects.isWrite && result.deny === undefined ? { ...result, kind: Kind.WRITE } : result;
};

const evaluateCommand = (segment, ctx, segmentCount) => {
  const { words } = segment;
  if (words.length === 0) {
    return deny('redirection sans commande.');
  }
  const secretReason = checkSecretWords(words, ctx.cwds);
  if (secretReason !== null) {
    return deny(secretReason);
  }
  const name = words[0].value;
  if (name.includes('/')) {
    return deny('appeler la commande par son nom, sans chemin.');
  }
  const args = words.slice(1).map((w) => w.value);
  if (name === 'git') {
    return { ...evaluateGit(words, ctx), git: true };
  }
  if (name === 'gh') {
    return evaluateGh(words);
  }
  if (name === 'npm') {
    return evaluateNpm(words, ctx, segmentCount);
  }
  if (name === 'npx') {
    return evaluateNpx(words, ctx);
  }
  if (name === 'cd') {
    return evaluateCd(args, ctx);
  }
  if (WRITE_COMMANDS.has(name)) {
    return evaluateWriteCommand(name, words.slice(1), ctx);
  }
  if (READ_COMMANDS.has(name)) {
    const validate = READ_VALIDATORS[name];

    return validate === undefined ? read() : validate(args, ctx, words.slice(1));
  }
  // The interpreter stays refused; only its exact version query runs nothing.
  if (name === 'node' && isVersionQuery(args)) {
    return read();
  }
  if (Object.hasOwn(DENIED_COMMANDS, name)) {
    return deny(`${name} : ${DENIED_COMMANDS[name]}`);
  }

  return deny(
    `commande inconnue du harness : ${name}. Ajouter une commande se fait par un humain, avec ses tests.`,
  );
};

/**
 * Evaluates a shell command line.
 * @param {string} command
 * @param {{repoRoot: string, cwd: string, mode: string, scripts: string[],
 *   git: {currentBranch: () => string | null, upstream: () => string | null, isBranch: (name: string) => boolean}}} context
 * @returns {{decision: 'allow' | 'ask' | 'deny', reason: string, action?: 'lock'}}
 */
export const evaluateBash = (command, context) => {
  const parsed = tokenize(command);
  if (!parsed.ok) {
    return { decision: 'deny', reason: parsed.reason };
  }
  if (parsed.segments.length === 0) {
    return { decision: 'deny', reason: 'commande vide.' };
  }
  const startCwd = realResolve(context.cwd);
  if (!isInside(startCwd, context.repoRoot)) {
    return { decision: 'deny', reason: 'répertoire courant hors du dépôt.' };
  }
  let cwds = [startCwd];
  let isWrite = false;
  let isGit = false;
  let isLock = false;
  let branchMayChange = false;
  let createdBranches = [];
  for (const segment of parsed.segments) {
    const result = evaluateSegment(
      segment,
      { ...context, cwds, branchMayChange, createdBranches },
      parsed.segments.length,
    );
    if (result.deny !== undefined) {
      return { decision: 'deny', reason: result.deny };
    }
    isWrite = isWrite || result.kind === Kind.WRITE;
    isGit = isGit || result.git === true;
    isLock = isLock || result.kind === Kind.LOCK;
    // The hook reads the branch before the line runs: once a segment may
    // switch branch or upstream, later segments cannot rely on it.
    branchMayChange = branchMayChange || result.changesBranch === true;
    // A created branch counts while every command since its creation is
    // joined by `&&`: after `;`, `||` or `|` the next command also runs when
    // the creation failed, and the name may then be a tag. When it succeeds,
    // git refuses to push a name that is both a branch and a tag.
    createdBranches =
      segment.separator === '&&' ? [...createdBranches, ...(result.createdBranches ?? [])] : [];
    if (result.cwds !== undefined) {
      // A failed cd leaves the shell where it was: keep every possible directory.
      cwds = [...new Set([...cwds, ...result.cwds])];
    }
  }
  if (isLock) {
    return { decision: 'allow', reason: 'verrouillage du harness', action: 'lock' };
  }
  if (context.mode === Mode.DEV) {
    return { decision: 'allow', reason: 'mode DEV' };
  }
  if (isWrite || isGit) {
    return {
      decision: 'ask',
      reason: 'mode LOCKED : écriture ou commande git, confirmation demandée.',
    };
  }

  return { decision: 'allow', reason: 'lecture' };
};
