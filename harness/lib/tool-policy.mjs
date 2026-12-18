/**
 * Policy for the non-shell tools: file tools, search tools, web fetch and
 * MCP servers. Shell tools are delegated to bash-policy.
 */
import path from 'node:path';

import { evaluateBash } from './bash-policy.mjs';
import { Mode } from './mode.mjs';
import {
  containsCredentialPath,
  isAgentScratchPath,
  isInside,
  isProtectedPath,
  isSecretPath,
  mayContainSecrets,
  mayMatchSecret,
  realResolve,
  resolvePath,
  resolveViews,
} from './paths.mjs';
import { findSecrets } from './secrets.mjs';

const FILE_WRITE_TOOLS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'];
const SHELL_TOOLS = ['Bash', 'Monitor'];

/*
 * Write detection on an MCP tool name, denied even on an allowlisted server (an allowlist
 * entry such as `get\w*` must not let `getOrDeleteX` through). The name is split into
 * words (snake_case and camelCase) so that a read whose words merely contain a write verb
 * (getOpenEditors, list_assets, list_types, shared_results) is not mistaken for a write.
 */

/** Fragments that denote a write wherever they appear, even inside a word (overwrite, uninstall). */
const MCP_WRITE_FRAGMENTS =
  /(create|update|delete|remove|publish|upload|merge|install|terminate|allocate|certify|write)/i;

/** Words that always denote a write, wherever they appear in the name. */
const MCP_WRITE_WORDS = new Set([
  'add',
  'archive',
  'assign',
  'click',
  'declare',
  'insert',
  'launch',
  'login',
  'logout',
  'move',
  'patch',
  'press',
  'put',
  'rename',
  'replace',
  'resolve',
  'send',
  'swipe',
  'unpin',
  'unshare',
  'unwatch',
  'upsert',
]);

/**
 * Words that are a write as a verb but also a common noun (an issue type, a release, a
 * comment): a write when they lead the name or follow a connective (get_and_set_x).
 */
const MCP_AMBIGUOUS_WRITE_WORDS = new Set([
  'batch',
  'clear',
  'comment',
  'copy',
  'edit',
  'fold',
  'import',
  'pin',
  'post',
  'push',
  'release',
  'reply',
  'set',
  'share',
  'transition',
  'type',
  'watch',
]);

const CONNECTIVE_WORDS = new Set(['and', 'or', 'then']);

/** Splits an MCP verb into lower-case words: `getJiraIssue` and `get_jira_issue` alike. */
const splitWords = (verb) => {
  const words = [];
  for (const part of verb.split(/[^A-Za-z0-9]+/)) {
    const spaced = part
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
    for (const word of spaced.split(' ')) {
      if (word !== '') {
        words.push(word.toLowerCase());
      }
    }
  }

  return words;
};

const isMcpWrite = (verb) => {
  if (MCP_WRITE_FRAGMENTS.test(verb)) {
    return true;
  }
  const words = splitWords(verb);
  for (const [index, word] of words.entries()) {
    if (MCP_WRITE_WORDS.has(word)) {
      return true;
    }
    const isLeading = index === 0 || CONNECTIVE_WORDS.has(words[index - 1]);
    if (isLeading && MCP_AMBIGUOUS_WRITE_WORDS.has(word)) {
      return true;
    }
  }

  return false;
};

/** Upper bound on the nesting walked in a tool input: deeper values are scanned as JSON. */
const MAX_INPUT_DEPTH = 32;

/** Every string of a tool input, keys included, so each one is scanned on its own. */
const collectStrings = (value, depth = 0) => {
  if (typeof value === 'string') {
    return [value];
  }
  if (value === null || typeof value !== 'object') {
    return [];
  }
  if (depth >= MAX_INPUT_DEPTH) {
    return [JSON.stringify(value)];
  }
  const strings = [];
  for (const [key, child] of Object.entries(value)) {
    strings.push(key, ...collectStrings(child, depth + 1));
  }

  return strings;
};

const safeDecode = (text) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

/** Names of the secrets carried by a tool input, raw or percent-encoded. */
const findSecretsInInput = (input) => {
  const names = new Set();
  for (const text of collectStrings(input)) {
    for (const name of [...findSecrets(text), ...findSecrets(safeDecode(text))]) {
      names.add(name);
    }
  }

  return [...names];
};

/**
 * Read-only MCP tools, per server. Any other MCP tool is denied: a new
 * server may write files (a screenshot saved to a path) or remote state.
 */
const MCP_READ_ONLY = {
  'claude-vscode': /^(getDiagnostics|getOpenEditors|getTerminalCommands)$/,
  ide: /^getDiagnostics$/,
  claude_ai_Atlassian: /^(get\w*|search\w*|lookup\w*|fetch|atlassianUserInfo)$/,
  claude_ai_Claude_Docs: /^(read|query|guide)$/,
  claude_ai_Claude_Data:
    /^(get_live_results|list_certified_queries|get_certified_query_source|shared_results)$/,
  claude_ai_Meetings: /^(get_\w+|list_\w+)$/,
  'claude-artifacts':
    /^(get_artifact|read_artifact|list_artifacts|guide|read_file|list_files|read_comments|read_all_comments|list_types|describe_type|describe_capabilities|read_declaration|list_assets|read_asset|read_shared_artifact|db_get|db_list|db_whoami|db_usage|db_profiles|db_rules_get)$/,
  'mobile-mcp': /^(mobile_list_\w+|mobile_get_\w+|mobile_take_screenshot)$/,
};

/**
 * Expands the `{a,b}` alternatives of a glob (nested ones included).
 * Returns null when a brace is unbalanced.
 */
const expandBraces = (glob) => {
  const open = glob.indexOf('{');
  if (open === -1) {
    return glob.includes('}') ? null : [glob];
  }
  let depth = 0;
  const commas = [];
  for (let i = open; i < glob.length; i += 1) {
    if (glob[i] === '{') {
      depth += 1;
    } else if (glob[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        const bounds = [open, ...commas, i];
        const results = [];
        for (let k = 0; k < bounds.length - 1; k += 1) {
          const expanded = expandBraces(
            glob.slice(0, open) + glob.slice(bounds[k] + 1, bounds[k + 1]) + glob.slice(i + 1),
          );
          if (expanded === null) {
            return null;
          }
          results.push(...expanded);
        }

        return results;
      }
    } else if (glob[i] === ',' && depth === 1) {
      commas.push(i);
    }
  }

  return null;
};

const allow = (reason) => ({ decision: 'allow', reason });
const ask = (reason) => ({ decision: 'ask', reason });
const deny = (reason) => ({ decision: 'deny', reason });

const checkWritePath = (filePath, context) => {
  if (typeof filePath !== 'string' || filePath === '') {
    return deny('chemin de fichier attendu.');
  }
  for (const target of resolveViews(filePath, context.cwd)) {
    if (isSecretPath(target)) {
      return deny(`fichier de secrets refusé : ${filePath}`);
    }
    if (isAgentScratchPath(target)) {
      continue;
    }
    if (!isInside(target, context.repoRoot)) {
      return deny(`écriture hors du dépôt refusée : ${filePath}`);
    }
    if (isProtectedPath(target, context.repoRoot)) {
      return deny(
        `chemin protégé par le harness (modifiable par un humain seulement) : ${filePath}`,
      );
    }
  }

  return null;
};

const writtenContent = (toolName, input) => {
  switch (toolName) {
    case 'Write':
      return input.content;
    case 'Edit':
      return input.new_string;
    case 'MultiEdit':
      return (input.edits ?? []).map((e) => e.new_string ?? '').join('\n');
    case 'NotebookEdit':
      return input.new_source;
    default:
      return '';
  }
};

const evaluateFileWrite = (toolName, input, context) => {
  // Every path field present is checked: a tool may honour either of them.
  const filePaths = [input.file_path, input.notebook_path].filter((p) => p !== undefined);
  for (const filePath of filePaths.length > 0 ? filePaths : [undefined]) {
    const pathDecision = checkWritePath(filePath, context);
    if (pathDecision !== null) {
      return pathDecision;
    }
  }
  const secrets = findSecrets(String(writtenContent(toolName, input) ?? ''));
  if (secrets.length > 0) {
    return deny(
      `le contenu contient un secret (${secrets.join(', ')}) : le mettre dans GitHub Secrets ou EAS.`,
    );
  }

  return context.mode === Mode.DEV
    ? allow('mode DEV')
    : ask('mode LOCKED : écriture, confirmation demandée.');
};

const evaluateRead = (input, context) => {
  const filePath = input.file_path;
  if (typeof filePath !== 'string' || filePath === '') {
    return deny('chemin de fichier attendu.');
  }
  const [absolutePath, ...resolved] = resolveViews(filePath, context.cwd);
  if (mayMatchSecret(absolutePath) || resolved.some((target) => isSecretPath(target))) {
    return deny(`lecture d’un fichier de secrets refusée : ${filePath}`);
  }

  return allow('lecture');
};

const evaluateGlob = (input, context) => {
  const rawPattern = typeof input.pattern === 'string' ? input.pattern : '';
  const patterns = expandBraces(rawPattern);
  if (patterns === null) {
    return deny(`motif avec accolades non fermées : ${rawPattern}`);
  }
  for (const pattern of patterns) {
    const decision = evaluateGlobPattern(pattern, input, context);
    if (decision.decision !== 'allow') {
      return decision;
    }
  }

  return allow('recherche de noms de fichiers');
};

const evaluateGlobPattern = (pattern, input, context) => {
  const base = resolvePath(input.path ?? context.cwd, context.cwd);
  const fullPattern = resolvePath(pattern, base);
  // Static part of the pattern: an absolute pattern such as `~/.ssh/*` ignores the base path.
  const staticSegments = [];
  for (const segment of fullPattern.split(path.sep)) {
    if (/[*?[\]{}]/.test(segment)) {
      break;
    }
    staticSegments.push(segment);
  }
  const staticPrefix = staticSegments.join(path.sep) || path.sep;
  const baseViews = resolveViews(input.path ?? context.cwd, context.cwd);
  for (const candidate of [...baseViews, staticPrefix]) {
    if (isSecretPath(candidate) || isSecretPath(realResolve(candidate))) {
      return deny('recherche dans un dossier de secrets refusée.');
    }
  }
  // Outside the repository, a pattern that may reach a secret directory of the home is refused.
  if (!isInside(fullPattern, context.repoRoot) && mayMatchSecret(fullPattern)) {
    return deny(`motif qui peut viser un fichier de secrets : ${pattern}`);
  }

  return allow('recherche de noms de fichiers');
};

/** True when the glob filter restricts Grep to names that cannot be secrets. */
const isSafeGrepFilter = (glob) => {
  if (typeof glob !== 'string' || glob === '') {
    return false;
  }
  const patterns = expandBraces(glob);
  if (patterns === null) {
    return false;
  }

  // A leading `!` negates the filter in ripgrep: `!*.ts` searches every other file.
  return patterns.every(
    (pattern) =>
      pattern !== '' &&
      !pattern.startsWith('!') &&
      // ripgrep's globs match a leading dot: `*env` and `*.local` select `.env*`.
      !mayMatchSecret(path.join('/', 'x', pattern.replace(/^(\*\*\/)+/, '')), {
        isDotMatched: true,
      }),
  );
};

const evaluateGrep = (input, context) => {
  const targets = resolveViews(input.path ?? context.cwd, context.cwd);
  if (targets.some((target) => isSecretPath(target))) {
    return deny('recherche dans un fichier de secrets refusée.');
  }
  if (targets.some((target) => containsCredentialPath(target))) {
    return deny('recherche dans un dossier qui contient des identifiants du poste refusée.');
  }
  if (isSafeGrepFilter(input.glob)) {
    return allow('recherche filtrée');
  }
  if (targets.some((target) => mayContainSecrets(target))) {
    return deny(
      'ce dossier contient des secrets : restreindre la recherche avec glob (ex. "*.ts") ou viser un sous-dossier.',
    );
  }

  return allow('recherche');
};

const evaluateWebFetch = (input) => {
  let url;
  try {
    url = new URL(String(input.url ?? ''));
  } catch {
    return deny('URL invalide.');
  }
  if (url.protocol !== 'https:') {
    return deny('seules les URL https sont admises.');
  }
  if (/gitlab/i.test(url.hostname)) {
    return deny('ce projet ne contacte jamais GitLab.');
  }
  if (url.username !== '' || url.password !== '') {
    return deny('URL avec identifiants refusée.');
  }
  const secrets = [...findSecrets(url.href), ...findSecrets(safeDecode(url.href))];
  if (secrets.length > 0) {
    return deny(`URL qui contient un secret refusée (${[...new Set(secrets)].join(', ')}).`);
  }

  return allow('lecture web');
};

const evaluateMcp = (toolName, input) => {
  const [, server = '', ...verbParts] = toolName.split('__');
  const verb = verbParts.join('__');
  if (/gitlab/i.test(toolName)) {
    return deny('ce projet ne contacte jamais GitLab.');
  }
  // A read-only tool still sends its arguments to a third-party service.
  const secrets = findSecretsInInput(input);
  if (secrets.length > 0) {
    return deny(`appel MCP qui contient un secret refusé (${secrets.join(', ')}).`);
  }
  if (isMcpWrite(verb)) {
    return deny(`outil MCP en écriture refusé dans ce dépôt : ${toolName}`);
  }
  const readOnly = Object.hasOwn(MCP_READ_ONLY, server) ? MCP_READ_ONLY[server] : null;
  if (readOnly === null || !readOnly.test(verb)) {
    return deny(
      `outil MCP hors de la liste des lectures admises : ${toolName} (l’ajouter se fait par un humain).`,
    );
  }

  return allow('outil MCP en lecture');
};

/**
 * Evaluates a tool call.
 * @param {{tool_name: string, tool_input: Record<string, unknown>, hook_event_name?: string}} call
 * @param {{repoRoot: string, cwd: string, mode: string, scripts: string[], git: object}} context
 * @returns {{decision: 'allow' | 'ask' | 'deny', reason: string, action?: 'lock'}}
 */
export const evaluateTool = (call, context) => {
  const toolName = call.tool_name;
  const input = call.tool_input ?? {};
  if (SHELL_TOOLS.includes(toolName)) {
    return evaluateBash(String(input.command ?? ''), context);
  }
  if (toolName === 'PowerShell') {
    return deny('PowerShell refusé : le harness ne sait analyser que la syntaxe bash.');
  }
  if (FILE_WRITE_TOOLS.includes(toolName)) {
    return evaluateFileWrite(toolName, input, context);
  }
  switch (toolName) {
    case 'Read':
      return evaluateRead(input, context);
    case 'Glob':
      return evaluateGlob(input, context);
    case 'Grep':
      return evaluateGrep(input, context);
    case 'WebFetch':
      return evaluateWebFetch(input);
    default:
      break;
  }
  if (toolName.startsWith('mcp__')) {
    return evaluateMcp(toolName, input);
  }
  // A permission request for a tool the harness does not guard (WebSearch, ExitPlanMode,
  // Skill…) goes to the human instead of being refused outright: the PreToolUse matcher only
  // lists the guarded tools, so this is the only hook such a tool reaches. Its input is still
  // checked for secrets. Any other event keeps refusing unknown tools (fail closed).
  if (call.hook_event_name === 'PermissionRequest') {
    const secrets = findSecretsInInput(input);
    if (secrets.length > 0) {
      return deny(`appel qui contient un secret refusé (${secrets.join(', ')}).`);
    }

    return ask(`outil hors du périmètre du harness : ${toolName}, décision laissée à l’humain.`);
  }

  return deny(`outil inconnu du harness : ${toolName}`);
};
