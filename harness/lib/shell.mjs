/**
 * Fail-closed tokenizer for the subset of shell syntax the agent may use.
 *
 * The goal is not to emulate bash: it is to recognise a small, predictable
 * subset and to refuse everything else. Anything that would let a command
 * be built at run time (substitutions, variables, subshells, here-docs,
 * background jobs, leading environment assignments) is rejected, so the words
 * the policy inspects are exactly the words bash will execute.
 */
import fs from 'node:fs';
import path from 'node:path';

import { expandHome, findBracketEnd } from './paths.mjs';

const fail = (reason) => ({ ok: false, reason });

const isFdDigit = (word) => word !== null && !word.quoted && /^[0-9]$/.test(word.value);

const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*\+?=/;

/**
 * Splits a command line into segments (simple commands) separated by `;`,
 * `&&`, `||`, `|` or new lines. Each segment holds its words and its
 * redirections. Returns `{ ok: false, reason }` on any unsupported syntax.
 *
 * Each segment also holds `separator`, the operator that follows it (`;`,
 * `&&`, `||`, `|`, or `null` at the end of the line); a new line counts as `;`.
 *
 * A word is `{ value, glob, quoted }`: `value` is the word after quote
 * removal and tilde expansion, `glob` is true when it holds an unquoted
 * `*`, `?` or `[`.
 */
/** Characters after which a `$` inside double quotes stays a literal dollar. */
const LITERAL_DOLLAR_FOLLOWERS = ['"', ' ', '\t', ')', '|', '/', '.'];

/** A brace pair of git's `@{…}` syntax, with no comma and no `..` inside. */
const REFLOG_BRACES = /^\{[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\}/;

export const tokenize = (command) => {
  if (typeof command !== 'string') {
    return fail('commande absente');
  }
  const segments = [];
  let words = [];
  let redirects = [];
  let current = null;
  let pendingRedirect = null;
  let error = null;

  const startWord = () => {
    if (current === null) {
      current = { value: '', glob: false, quoted: false, tilde: false };
    }
  };

  const endWord = () => {
    if (current === null) {
      return;
    }
    const word = current;
    current = null;
    if (word.tilde) {
      if (word.value === '~' || word.value.startsWith('~/')) {
        word.value = expandHome(word.value);
      } else {
        error = `forme de tilde non prise en charge : ${word.value}`;
        return;
      }
    }
    const finalWord = { value: word.value, glob: word.glob, quoted: word.quoted };
    if (pendingRedirect !== null) {
      redirects.push({ ...pendingRedirect, target: finalWord.value, glob: finalWord.glob });
      pendingRedirect = null;

      return;
    }
    words.push(finalWord);
  };

  const endSegment = (separator = null) => {
    endWord();
    if (pendingRedirect !== null) {
      error = 'redirection sans cible';
      return;
    }
    if (words.length > 0 && ASSIGNMENT.test(words[0].value)) {
      error = `affectation de variable en tête de commande refusée : ${words[0].value}`;
      return;
    }
    if (words.length > 0 || redirects.length > 0) {
      segments.push({ words, redirects, separator });
    }
    words = [];
    redirects = [];
  };

  let i = 0;
  while (i < command.length && error === null) {
    const c = command[i];
    const next = command[i + 1];

    if (c === ' ' || c === '\t') {
      endWord();
      i += 1;
      continue;
    }
    if (c === '\n') {
      endSegment(';');
      i += 1;
      continue;
    }
    if (c === '#' && current === null) {
      while (i < command.length && command[i] !== '\n') {
        i += 1;
      }
      continue;
    }
    if (c === '\\') {
      if (next === undefined) {
        return fail('barre oblique inverse en fin de commande');
      }
      if (next === '\n') {
        i += 2;
        continue;
      }
      startWord();
      current.value += next;
      current.quoted = true;
      i += 2;
      continue;
    }
    if (c === "'") {
      const end = command.indexOf("'", i + 1);
      if (end === -1) {
        return fail('apostrophe non fermée');
      }
      startWord();
      current.value += command.slice(i + 1, end);
      current.quoted = true;
      i = end + 1;
      continue;
    }
    if (c === '"') {
      startWord();
      current.quoted = true;
      let j = i + 1;
      let closed = false;
      while (j < command.length) {
        const d = command[j];
        if (d === '"') {
          closed = true;
          break;
        }
        // Inside double quotes, bash and zsh keep a `$` that no name,
        // brace, parenthesis or special parameter follows (`"Result$"`).
        if (d === '$' && LITERAL_DOLLAR_FOLLOWERS.includes(command[j + 1])) {
          current.value += d;
          j += 1;
          continue;
        }
        if (d === '$' || d === '`') {
          return fail('substitution ou variable refusée ($, `) : écrire la valeur en clair');
        }
        if (d === '\\') {
          const escaped = command[j + 1];
          if (escaped === '\n') {
            j += 2;
            continue;
          }
          if (escaped === '$' || escaped === '`' || escaped === '"' || escaped === '\\') {
            current.value += escaped;
            j += 2;
            continue;
          }
        }
        current.value += d;
        j += 1;
      }
      if (!closed) {
        return fail('guillemet non fermé');
      }
      i = j + 1;
      continue;
    }
    if (c === '$' || c === '`') {
      return fail('substitution ou variable refusée ($, `) : écrire la valeur en clair');
    }
    // `@{u}`, `stash@{0}`, `@{1.day.ago}`: neither bash nor zsh expands a
    // brace pair without a comma or `..`, so git's reflog syntax is literal.
    const reflogSuffix =
      c === '{' && command[i - 1] === '@' ? REFLOG_BRACES.exec(command.slice(i)) : null;
    if (reflogSuffix !== null && current !== null) {
      current.value += reflogSuffix[0];
      i += reflogSuffix[0].length;
      continue;
    }
    if (c === '(' || c === ')' || c === '{' || c === '}') {
      return fail(`caractère « ${c} » refusé hors guillemets (sous-shell, groupe ou accolades)`);
    }
    if (c === ';') {
      endSegment(';');
      i += 1;
      continue;
    }
    if (c === '&') {
      if (next === '&') {
        endSegment('&&');
        i += 2;
        continue;
      }
      if (next === '>') {
        endWord();
        const isAppend = command[i + 2] === '>';
        pendingRedirect = { op: isAppend ? '&>>' : '&>', fd: '&' };
        i += isAppend ? 3 : 2;
        continue;
      }

      return fail('exécution en arrière-plan (&) refusée');
    }
    if (c === '|') {
      if (next === '&') {
        return fail('« |& » refusé');
      }
      endSegment(next === '|' ? '||' : '|');
      i += next === '|' ? 2 : 1;
      continue;
    }
    if (c === '>' || c === '<') {
      if (pendingRedirect !== null) {
        return fail('redirections enchaînées refusées');
      }
      let fd = c === '>' ? '1' : '0';
      if (isFdDigit(current)) {
        fd = current.value;
        current = null;
      } else {
        endWord();
      }
      if (c === '<') {
        if (next === '<' || next === '(' || next === '>' || next === '&') {
          return fail('here-doc, substitution de processus ou « <> » refusés');
        }
        pendingRedirect = { op: '<', fd };
        i += 1;
        continue;
      }
      if (next === '(') {
        return fail('substitution de processus refusée');
      }
      let j = i + 1;
      const isAppend = command[j] === '>';
      if (isAppend || command[j] === '|') {
        j += 1;
      }
      if (command[j] === '&') {
        const target = command[j + 1];
        const after = command[j + 2];
        const isTargetValid = target === '1' || target === '2';
        const isEnd = after === undefined || /[\s;&|]/.test(after);
        if (!isTargetValid || !isEnd) {
          return fail('duplication de descripteur refusée (seuls 2>&1 et 1>&2 sont admis)');
        }
        redirects.push({ op: '>&', fd, target });
        i = j + 2;
        continue;
      }
      pendingRedirect = { op: isAppend ? '>>' : '>', fd };
      i = j;
      continue;
    }
    if (c === '*' || c === '?' || c === '[') {
      startWord();
      current.value += c;
      current.glob = true;
      i += 1;
      continue;
    }
    if (c === '~' && current === null) {
      startWord();
      current.tilde = true;
      current.value += c;
      i += 1;
      continue;
    }
    // zsh expands an unquoted `=cmd` to the absolute path of `cmd` (EQUALS
    // option), which would turn a word into a path outside the repository.
    if (
      c === '=' &&
      current === null &&
      i + 1 < command.length &&
      !/[\s;&|<>]/.test(command[i + 1])
    ) {
      return fail('mot commençant par « = » refusé (expansion de commande zsh)');
    }
    startWord();
    current.value += c;
    i += 1;
  }
  if (error === null) {
    endSegment();
  }
  if (error !== null) {
    return fail(error);
  }

  return { ok: true, segments };
};

const MAX_GLOB_MATCHES = 5000;

const globSegmentToRegExp = (segment) => {
  let source = '';
  let i = 0;
  while (i < segment.length) {
    const c = segment[i];
    if (c === '*') {
      source += '[^/]*';
    } else if (c === '?') {
      source += '[^/]';
    } else if (c === '[') {
      // Any bracket expression (POSIX classes included) is over-approximated
      // as one character: more matches can only mean more paths checked.
      const end = findBracketEnd(segment, i);
      if (end === -1) {
        source += '\\[';
      } else {
        source += '[^/]';
        i = end;
      }
    } else {
      source += c.replace(/[.+^${}()|\\\]]/g, '\\$&');
    }
    i += 1;
  }

  return new RegExp(`^${source}$`);
};

/**
 * True when the glob segment may match the directory entry `name`, with the
 * rules of expandGlob (a leading dot must be matched explicitly; `**` and
 * `***` match any entry), case ignored: on a case-insensitive file system a
 * name differing only in case may name the same entry.
 */
export const mayGlobSegmentMatch = (segment, name) => {
  if (segment === '**' || segment === '***') {
    return true;
  }
  if (name.startsWith('.') && !segment.startsWith('.')) {
    return false;
  }
  const pattern = globSegmentToRegExp(segment);

  return new RegExp(pattern.source, 'i').test(name);
};

/**
 * Pushes `base` and every non-hidden directory below it into `result`.
 * Returns false when there are more than MAX_GLOB_MATCHES of them.
 */
const collectDirectories = (base, result) => {
  const pending = [base];
  while (pending.length > 0) {
    const directory = pending.pop() ?? '';
    result.push(directory);
    if (result.length > MAX_GLOB_MATCHES) {
      return false;
    }
    let entries = [];
    try {
      entries = fs.readdirSync(directory, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.name.startsWith('.') && entry.isDirectory()) {
        pending.push(path.join(directory, entry.name));
      }
    }
  }

  return true;
};

/**
 * Expands a glob against the file system the way bash and zsh do (a `**`
 * segment recursive as in zsh, dot files only matched by a pattern starting with a
 * dot, bracket expressions widened to any character). Returns the
 * matching absolute paths, an empty array when nothing matches (bash then
 * passes the word literally), or `null` when the expansion is too large.
 */
export const expandGlob = (absolutePattern) => {
  const segments = absolutePattern.split('/').filter((s) => s !== '');
  let bases = ['/'];
  for (const [index, segment] of segments.entries()) {
    const isGlob = /[*?[]/.test(segment);
    const nextBases = [];
    // zsh (the agent's shell) expands `**/` and `***/` to any depth of
    // directories, the base itself included.
    if ((segment === '**' || segment === '***') && index < segments.length - 1) {
      for (const base of bases) {
        if (!collectDirectories(base, nextBases)) {
          return null;
        }
      }
      bases = nextBases;
      continue;
    }
    for (const base of bases) {
      if (!isGlob) {
        nextBases.push(path.join(base, segment));
        continue;
      }
      let entries = [];
      try {
        entries = fs.readdirSync(base);
      } catch {
        continue;
      }
      const pattern = globSegmentToRegExp(segment);
      const candidates = segment.startsWith('.') ? ['.', '..', ...entries] : entries;
      for (const entry of candidates) {
        if (entry.startsWith('.') && !segment.startsWith('.')) {
          continue;
        }
        if (pattern.test(entry)) {
          nextBases.push(path.join(base, entry));
        }
      }
    }
    if (nextBases.length > MAX_GLOB_MATCHES) {
      return null;
    }
    bases = nextBases;
  }

  return bases.filter((candidate) => fs.existsSync(candidate));
};
