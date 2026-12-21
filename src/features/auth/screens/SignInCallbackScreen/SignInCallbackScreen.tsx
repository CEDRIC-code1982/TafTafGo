import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useSignInCallbackViewModel } from './hooks/useSignInCallbackViewModel';
import { SignInCallbackView } from './SignInCallbackView';
import type { RootStackParamList } from '../../../../navigation/types';

type SignInCallbackScreenProps = NativeStackScreenProps<RootStackParamList, 'SignInCallback'>;

/**
 * Container of the screen a sign-in link opens: reads the code from the link and wires the
 * ViewModel to the View. On success the root navigator swaps to the signed-in screens by itself.
 */
export const SignInCallbackScreen = (props: SignInCallbackScreenProps) => {
  const viewModel = useSignInCallbackViewModel(props.route.params?.code);

  return (
    <SignInCallbackView
      onBackToSignIn={() => props.navigation.replace('SignIn')}
      onRetry={viewModel.onRetry}
      status={viewModel.status}
    />
  );
};
