import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';

import { getStyles } from './styles';
import type { HomeContent, HomeViewModel } from './types';
import { Button, ButtonVariant } from '../../../../components/Button';
import { ScreenStateView } from '../../../../components/ScreenStateView';
import { Skeleton } from '../../../../components/Skeleton';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';

const SCOPE = 'home';

// Skeleton of the day label, about as wide as « Vendredi 18 décembre ».
const DAY_SKELETON_WIDTH = 160;
const DAY_SKELETON_HEIGHT = 14;

type HomeViewProps = HomeViewModel;

/** Pure view of the home screen: it renders the state its ViewModel hands it, nothing more. */
export const HomeView = (props: HomeViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.screen`}>
      <ScreenStateView
        renderLoading={() => (
          <Skeleton
            height={DAY_SKELETON_HEIGHT}
            testID={`${SCOPE}.day_skeleton`}
            width={DAY_SKELETON_WIDTH}
          />
        )}
        renderReady={(content: HomeContent) => (
          <Text style={styles.dayLabel} testID={`${SCOPE}.day_label`}>
            {content.dayLabel}
          </Text>
        )}
        scope={SCOPE}
        state={props.state}
      />
      <Text style={styles.title}>{FR.home.title}</Text>
      <Text style={styles.subtitle}>{FR.home.subtitle}</Text>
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
