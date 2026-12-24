import { Text, View } from 'react-native';

import { getAvatarStyles, getInitialStyles, getStyles } from './styles';
import { Button } from '../../../../../../components/Button';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';
import type { GroupPreviewContent } from '../../types';

interface GroupPreviewCardProps {
  /** Scope of the screen: the card is `<scope>.preview`. */
  scope: string;
  preview: GroupPreviewContent;
  isJoining: boolean;
  error?: string;
  onJoin: () => void;
}

/**
 * The group a valid code leads to (design/screens/RejoindreGroupe.html): its name, the first
 * members as overlapping initials, and the button to join it.
 */
export const GroupPreviewCard = (props: GroupPreviewCardProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View style={styles.mainContainer} testID={`${props.scope}.preview`}>
      <View style={styles.titleContainer}>
        <Text style={styles.eyebrow}>{FR.joinGroup.found}</Text>
        <Text style={styles.name} testID={`${props.scope}.group_name`}>
          {props.preview.name}
        </Text>
      </View>
      <View style={styles.membersContainer}>
        <View style={styles.avatarsContainer}>
          {props.preview.initials.map((initial, index) => (
            <View key={`${initial}${index}`} style={getAvatarStyles(theme, index)}>
              <Text style={getInitialStyles(theme, index)}>{initial}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.members}>{props.preview.membersLabel}</Text>
      </View>
      <Button
        isLoading={props.isJoining}
        label={FR.joinGroup.join}
        onPress={props.onJoin}
        testID={`${props.scope}.join_button`}
      />
      {props.error !== undefined && (
        <Text accessibilityRole="alert" style={styles.error} testID={`${props.scope}.join_error`}>
          {props.error}
        </Text>
      )}
    </View>
  );
};
