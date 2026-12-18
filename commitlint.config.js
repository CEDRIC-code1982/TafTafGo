/**
 * Commit message rules.
 *
 * Work-branch commits are free-form but must start with an allowed type; the PR
 * title (which becomes the squash commit on develop) follows the same format.
 * Scopes are optional (Dependabot uses `chore(deps): ...`).
 */
// Any trailer or footer that credits an AI tool: GitHub turns `Co-authored-by` trailers into
// listed contributors, and the PR body becomes the squash or merge commit message.
const ATTRIBUTION_PATTERNS = [
  /co-authored-by:[^\n]*\b(claude|anthropic|copilot|chatgpt|openai|gemini|cursor)\b/i,
  /noreply@anthropic\.com/i,
  /generated with \[?(claude|copilot|chatgpt|cursor)/i,
  /claude\.(ai|com)\/(code|claude-code)/i,
];

module.exports = {
  // Shared with .github/scripts/check-attribution.cjs (PR body and branch commits).
  attributionPatterns: ATTRIBUTION_PATTERNS,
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
