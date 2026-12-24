import { Text, View } from 'react-native';

import { getStyles } from './styles';
import type { GroupCreatedViewModel } from './types';
import { Button, ButtonVariant } from '../../../../components/Button';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { OnboardingLayout } from '../../components/OnboardingLayout';

const SCOPE = 'group_created';

interface GroupCreatedViewProps extends GroupCreatedViewModel {
  onContinue: () => void;
}

/** Pure view of the screen that shares the invitation code of the group just created. */
export const GroupCreatedView = (props: GroupCreatedViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <OnboardingLayout scope={SCOPE} text={props.content?.text} title={FR.groupCreated.title}>
      {props.content !== null && (
        <View style={styles.codeContainer}>
          <Text style={styles.codeLabel}>{FR.invitation.codeLabel}</Text>
          <Text selectable style={styles.code} testID={`${SCOPE}.code`}>
            {props.content.code}
          </Text>
          <Text style={styles.expiry} testID={`${SCOPE}.expiry`}>
            {props.content.expiryLabel}
          </Text>
        </View>
      )}
      <Button
        isDisabled={props.content === null}
        label={FR.invitation.share}
        onPress={props.onShare}
        testID={`${SCOPE}.share_button`}
      />
      <Button
        label={FR.groupCreated.next}
        onPress={props.onContinue}
        testID={`${SCOPE}.continue_button`}
        variant={ButtonVariant.OUTLINE}
      />
    </OnboardingLayout>
  );
};
