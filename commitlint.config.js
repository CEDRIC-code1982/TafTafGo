/**
 * Commit message rules.
 *
 * Work-branch commits are free-form but must start with an allowed type; the PR
 * title (which becomes the squash commit on main) follows the same format.
 * Scopes are optional (Dependabot uses `chore(deps): ...`).
 */
const ATTRIBUTION_PATTERNS = [/co-authored-by:\s*claude/i, /generated with \[?claude/i];

module.exports = {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        'no-tool-attribution': (parsed) => {
          const raw = parsed.raw ?? '';
          const hasAttribution = ATTRIBUTION_PATTERNS.some((pattern) => pattern.test(raw));

          return [!hasAttribution, 'commit messages must not carry an AI tool attribution'];
        },
      },
    },
  ],
  rules: {
    'type-enum': [2, 'always', ['feat', 'fix', 'chore', 'refact', 'perf', 'test', 'docs', 'ci']],
    // Subjects are written in French and may start with a capital letter.
    'subject-case': [0],
    'header-max-length': [2, 'always', 100],
    'body-max-line-length': [0],
    'footer-max-line-length': [0],
    'no-tool-attribution': [2, 'always'],
  },
};
