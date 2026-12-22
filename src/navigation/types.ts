/** Screens of the root stack and the params each one takes. */
export type RootStackParamList = {
  SignIn: undefined;
  /** Opened by a sign-in link; `code` is missing when the server sends an error instead. */
  SignInCallback: { code?: string } | undefined;
  Home: undefined;
};
