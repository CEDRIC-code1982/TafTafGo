import { useSignInViewModel } from './hooks/useSignInViewModel';
import { SignInView } from './SignInView';

/** Container of the sign-in screen: wires its ViewModel to its View. */
export const SignInScreen = () => {
  const viewModel = useSignInViewModel();

  return <SignInView {...viewModel} />;
};
