/**
 * Content patterns of secrets that must never enter the repository or the
 * app bundle. Only the Supabase publishable key and URL may be committed.
 *
 * Test fixtures build matching strings by concatenation so this file and
 * the tests never contain a real-looking secret themselves.
 */

/** @type {{name: string, pattern: RegExp}[]} */
export const SECRET_PATTERNS = [
  { name: 'clé secrète Supabase', pattern: /sb_secret_[A-Za-z0-9_-]{20,}/ },
  // A JWT payload holding "service_role". Base64 encodes it differently depending on its
  // offset modulo 3 inside the payload, so the pattern lists the stable core of each of the
  // three alignments (offset 0, 1 and 2), whatever the surrounding claims.
  {
    name: 'JWT service_role Supabase',
    pattern:
      /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*(?:c2VydmljZV9yb2xl|NlcnZpY2Vfcm9sZ|zZXJ2aWNlX3JvbG)[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+/,
  },
  // Every GitLab token prefix: personal, pipeline trigger, deploy, runner, CI job, OAuth app,
  // service account, feed, incoming mail, agent and SCIM tokens.
  {
    name: 'jeton GitLab',
    pattern:
      /\b(?:glpat|glptt|gldt|glrt|glcbt|gloas|glsoat|glft|glimt|glagent|glwt|glffct|glsct)-[A-Za-z0-9_-]{20,}/,
  },
  // A token assigned to a GitLab variable, whatever its format.
  { name: 'variable GITLAB_TOKEN', pattern: /GITLAB_TOKEN["']?\s*[=:]\s*["']?[A-Za-z0-9_-]{20,}/ },
  { name: 'jeton GitHub', pattern: /\bgh[pousr]_[A-Za-z0-9]{36,}/ },
  { name: 'jeton GitHub (fine-grained)', pattern: /github_pat_[A-Za-z0-9_]{40,}/ },
  { name: 'jeton Expo', pattern: /EXPO_TOKEN["']?\s*[=:]\s*["']?[A-Za-z0-9_-]{20,}/ },
  {
    name: 'clé service_role Supabase',
    pattern: /SUPABASE_SERVICE_ROLE_KEY["']?\s*[=:]\s*["']?[A-Za-z0-9._-]{20,}/,
  },
  { name: 'clé privée', pattern: /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY(?: BLOCK)?-----/ },
  {
    name: 'URL Postgres avec mot de passe',
    pattern:
      /postgres(?:ql)?(?:\+[a-z0-9]+)?:\/\/[^:/\s@]+:[^@\s]+@(?!localhost[:/]|127\.0\.0\.1[:/]|\[::1\])[^\s/]+/,
  },
];

/**
 * Returns the names of the secret kinds found in `content`, empty when clean.
 * @param {string} content
 * @returns {string[]}
 */
export const findSecrets = (content) => {
  const names = [];
  for (const { name, pattern } of SECRET_PATTERNS) {
    if (pattern.test(content)) {
      names.push(name);
    }
  }

  return names;
};
