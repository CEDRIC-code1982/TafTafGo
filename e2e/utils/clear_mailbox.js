/* global http, EMAIL */

// Deletes the emails already received by EMAIL in the local mailbox (Mailpit),
// so that the next code read is the one just asked for.
const query = encodeURIComponent(`to:"${EMAIL}"`);
const response = http.delete(`http://127.0.0.1:54324/api/v1/search?query=${query}`);

if (!response.ok) {
  throw new Error(`The local mailbox answered ${response.status} when clearing ${EMAIL}`);
}
