/**
 * After every edit of the business domain, the PostToolUse hook runs the
 * domain tests and hands any failure back to the agent (cost split, monthly
 * settlement: a broken rule must be seen at once, not at the end of the task).
 *
 * The command is the `test:domain` npm script, so that moving the domain
 * (e.g. to packages/domain) only changes package.json, not the locked harness.
 */
import path from 'node:path';

/** Paths, relative to the repository root, whose edition triggers the domain tests. */
export const DOMAIN_PATH_PREFIXES = [
  'src/services/domain/',
  'tests/services/domain/',
  'packages/domain/',
];

/** Tools whose call edits a file. */
export const EDIT_TOOLS = ['Edit', 'MultiEdit', 'NotebookEdit', 'Write'];

export const DOMAIN_TEST_SCRIPT = 'test:domain';

/** Lines of test output handed back to the agent on failure. */
export const MAX_REPORT_LINES = 40;

/** Returns the path edited by a tool call, or null when the call edits nothing. */
export const getEditedPath = (payload) => {
  if (!EDIT_TOOLS.includes(payload?.tool_name)) {
    return null;
  }
  const input = payload.tool_input ?? {};
  const candidate = input.file_path ?? input.notebook_path;

  return typeof candidate === 'string' && candidate !== '' ? candidate : null;
};

/** Returns the repository-relative POSIX path of a domain file, or null for any other file. */
export const getDomainRelativePath = (filePath, repoRoot) => {
  const relative = path.relative(repoRoot, path.resolve(repoRoot, filePath));
  if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) {
    return null;
  }
  const posixPath = relative.split(path.sep).join('/');

  return DOMAIN_PATH_PREFIXES.some((prefix) => posixPath.startsWith(prefix)) ? posixPath : null;
};

/** Keeps the end of the test output, where Jest prints the failures and the summary. */
export const summarizeTestOutput = (output, maxLines = MAX_REPORT_LINES) => {
  const lines = output.trimEnd().split('\n');

  return lines.slice(-maxLines).join('\n');
};
