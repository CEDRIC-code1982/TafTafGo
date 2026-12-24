import { Text, View } from 'react-native';

import { GroupPreviewCard } from './components/GroupPreviewCard';
import { getStyles } from './styles';
import type { JoinGroupViewModel } from './types';
import { Button, ButtonVariant } from '../../../../components/Button';
import { Field } from '../../../../components/Field';
import { Skeleton } from '../../../../components/Skeleton';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { OnboardingLayout } from '../../components/OnboardingLayout';

const SCOPE = 'join_group';

// Room the card of the group takes, kept while the code is being checked.
const PREVIEW_SKELETON_HEIGHT = 180;

interface JoinGroupViewProps extends JoinGroupViewModel {
  onCreateGroup: () => void;
  /** Opens the account; left out in the modal, whose user reaches it from their group. */
  onOpenAccount?: () => void;
  /** Closes the modal that joins another group. */
  onClose?: () => void;
}

/**
 * Pure view of the join screen (design/screens/RejoindreGroupe.html): the invitation code, the
 * group it leads to, and the way to create a group instead.
 */
export const JoinGroupView = (props: JoinGroupViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const isOtherGroup = props.onClose !== undefined;
  const title = isOtherGroup ? FR.joinGroup.otherTitle : FR.joinGroup.title;

  return (
    <OnboardingLayout onClose={props.onClose} scope={SCOPE} text={FR.joinGroup.text} title={title}>
      <Field
        autoCapitalize="characters"
        error={props.codeError}
        isCode
        label={FR.joinGroup.codeLabel}
        maxLength={props.codeMaxLength}
        onChangeText={props.onChangeCode}
        testID={`${SCOPE}.code`}
        value={props.code}
      />
      {props.isChecking && (
        <Skeleton
          height={PREVIEW_SKELETON_HEIGHT}
          testID={`${SCOPE}.preview_skeleton`}
          width="100%"
        />
      )}
      {props.preview !== null && (
        <GroupPreviewCard
          error={props.joinError}
          isJoining={props.isJoining}
          onJoin={props.onJoin}
          preview={props.preview}
          scope={SCOPE}
        />
      )}
      <View style={styles.dividerContainer}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerLabel}>{FR.joinGroup.or}</Text>
        <View style={styles.dividerLine} />
      </View>
      <View style={styles.createContainer}>
        <Button
          label={FR.joinGroup.create}
          onPress={props.onCreateGroup}
          testID={`${SCOPE}.create_button`}
          variant={ButtonVariant.OUTLINE}
        />
        <Text style={styles.createHelp}>{FR.joinGroup.createHelp}</Text>
      </View>
      {props.onOpenAccount !== undefined && (
        <View style={styles.footerContainer}>
          <Button
            label={FR.account.open}
            onPress={props.onOpenAccount}
            testID={`${SCOPE}.my_account_button`}
            variant={ButtonVariant.TEXT}
          />
        </View>
      )}
    </OnboardingLayout>
  );
};
