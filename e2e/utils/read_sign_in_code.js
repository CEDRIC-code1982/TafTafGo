/* global http, json, output, EMAIL */

// Reads the 6-digit code of the last email received by EMAIL in the local
// mailbox (Mailpit), and hands it to the flow as output.signInCode.
const MAILBOX_URL = 'http://127.0.0.1:54324/api/v1';

const readJson = (path) => {
  const response = http.get(`${MAILBOX_URL}${path}`);
  if (!response.ok) {
    throw new Error(`The local mailbox answered ${response.status} to ${path}`);
  }

  return json(response.body);
};

const query = encodeURIComponent(`to:"${EMAIL}"`);
const messages = readJson(`/search?query=${query}&limit=1`).messages ?? [];
if (messages.length === 0) {
  throw new Error(`No email received by ${EMAIL} yet`);
}

const code = /\b\d{6}\b/.exec(readJson(`/message/${messages[0].ID}`).HTML);
if (code === null) {
  throw new Error('No code in the email: restart Supabase to load supabase/templates');
}

output.signInCode = code[0];
