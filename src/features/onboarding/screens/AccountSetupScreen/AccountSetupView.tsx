import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import { getStyles } from './styles';
import type { AccountSetupViewModel } from './types';
import { Button, ButtonVariant } from '../../../../components/Button';
import { ScreenStateView } from '../../../../components/ScreenStateView';
import { Skeleton } from '../../../../components/Skeleton';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';

const SCOPE = 'account_setup';

// Skeleton of a title and a field, the shape of the screens that follow.
const TITLE_SKELETON_WIDTH = 220;
const TITLE_SKELETON_HEIGHT = 30;
const FIELD_SKELETON_WIDTH = 320;
const FIELD_SKELETON_HEIGHT = 52;

type AccountSetupViewProps = AccountSetupViewModel;

/** Pure view of the screen shown while the account loads, or when it could not load. */
export const AccountSetupView = (props: AccountSetupViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.screen`}>
      <View style={styles.stateContainer}>
        <ScreenStateView
          renderLoading={() => (
            <View style={styles.skeletonContainer} testID={`${SCOPE}.skeleton`}>
              <Skeleton height={TITLE_SKELETON_HEIGHT} width={TITLE_SKELETON_WIDTH} />
              <Skeleton height={FIELD_SKELETON_HEIGHT} width={FIELD_SKELETON_WIDTH} />
            </View>
          )}
          renderReady={() => null}
          scope={SCOPE}
          state={props.state}
        />
      </View>
      <Button
        isLoading={props.isSigningOut}
        label={FR.account.signOut}
        onPress={props.onSignOut}
        testID={`${SCOPE}.sign_out_button`}
        variant={ButtonVariant.TEXT}
      />
      <StatusBar style="auto" />
    </View>
  );
};
