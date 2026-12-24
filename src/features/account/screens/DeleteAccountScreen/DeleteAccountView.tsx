import { StatusBar } from 'expo-status-bar';
import { ScrollView, Text, View } from 'react-native';

import { GroupDepartureCard } from './components/GroupDepartureCard';
import { getStyles } from './styles';
import type { DeleteAccountContent, DeleteAccountViewModel } from './types';
import { ActionErrorBanner } from '../../../../components/ActionErrorBanner';
import { Button, ButtonVariant } from '../../../../components/Button';
import { ScreenStateView } from '../../../../components/ScreenStateView';
import { Skeleton } from '../../../../components/Skeleton';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { FormHeader } from '../../../today';

const SCOPE = 'delete_account';

const SKELETONS = [
  { id: 'group', height: 120 },
  { id: 'notes', height: 220 },
];

/** What becomes of the data, whatever the groups. */
const NOTES = [
  { id: 'erased', title: FR.deleteAccount.erasedTitle, text: FR.deleteAccount.erasedText },
  { id: 'kept', title: FR.deleteAccount.keptTitle, text: FR.deleteAccount.keptText },
  { id: 'backups', title: FR.deleteAccount.backupsTitle, text: FR.deleteAccount.backupsText },
];

type DeleteAccountViewProps = Omit<DeleteAccountViewModel, 'onDelete'> & {
  /** Asks for the last confirmation; nothing is deleted yet. */
  onAskDelete: () => void;
  onClose: () => void;
};

/** What deleting the account does, group by group, before the last confirmation. */
export const DeleteAccountView = (props: DeleteAccountViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  const renderLoading = () => (
    <View style={styles.blocksContainer}>
      {SKELETONS.map((skeleton) => (
        <Skeleton
          height={skeleton.height}
          key={skeleton.id}
          testID={`${SCOPE}.skeleton_${skeleton.id}`}
          width="100%"
        />
      ))}
    </View>
  );

  const renderReady = (content: DeleteAccountContent) => (
    <View style={styles.blocksContainer}>
      <Text style={styles.intro}>{FR.deleteAccount.intro}</Text>
      {content.groups.map((group) => (
        <GroupDepartureCard group={group} key={group.id} scope={SCOPE} />
      ))}
      {NOTES.map((note) => (
        <View key={note.id} style={styles.noteContainer} testID={`${SCOPE}.note_${note.id}`}>
          <Text accessibilityRole="header" style={styles.noteTitle}>
            {note.title}
          </Text>
          <Text style={styles.noteText}>{note.text}</Text>
        </View>
      ))}
      {props.error !== null && (
        // Not `error_banner`: the card of a summary that cannot be read again may show too.
        <ActionErrorBanner message={props.error} testID={`${SCOPE}.delete_error_banner`} />
      )}
      <Button
        isLoading={props.isDeleting}
        label={FR.deleteAccount.submit}
        onPress={props.onAskDelete}
        testID={`${SCOPE}.delete_button`}
        variant={ButtonVariant.DANGER}
      />
      <Button
        isDisabled={props.isDeleting}
        label={FR.deleteAccount.keep}
        onPress={props.onClose}
        testID={`${SCOPE}.keep_button`}
        variant={ButtonVariant.TEXT}
      />
    </View>
  );

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.screen`}>
      <ScrollView contentContainerStyle={styles.contentContainer}>
        <FormHeader onClose={props.onClose} scope={SCOPE} title={FR.deleteAccount.title} />
        <ScreenStateView
          renderLoading={renderLoading}
          renderReady={renderReady}
          scope={SCOPE}
          state={props.state}
        />
      </ScrollView>
      <StatusBar style="auto" />
    </View>
  );
};
