/** URL scheme of the app, declared in app.json: links starting with it open the app. */
export const APP_SCHEME = 'taftafgo';

/** Path a sign-in link leads to, with the code to exchange as its `code` parameter. */
export const SIGN_IN_CALLBACK_PATH = 'auth/callback';

/**
 * Where the sign-in e-mail sends the user back. The auth server only redirects to the URLs
 * allowed in its settings: this one must be listed there.
 */
export const SIGN_IN_REDIRECT_URL = `${APP_SCHEME}://${SIGN_IN_CALLBACK_PATH}`;
