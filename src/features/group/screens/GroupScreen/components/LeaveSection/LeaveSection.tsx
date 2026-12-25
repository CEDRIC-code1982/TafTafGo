import { Pressable, Text, View } from 'react-native';

import { getStyles } from './styles';
import { ActionErrorBanner } from '../../../../../../components/ActionErrorBanner';
import { Avatar, AvatarTone } from '../../../../../../components/Avatar';
import { Button, ButtonVariant } from '../../../../../../components/Button';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';
import type { LeaveRequest, SuccessorItem } from '../../types';

interface LeaveSectionProps {
  /** Why the user could not leave, null when there is nothing to say. */
  error: string | null;
  /** The user is choosing who becomes admin after them. */
  isChoosing: boolean;
  isLeaving: boolean;
  /** What to confirm to leave, null when a replacement has to be chosen first. */
  leaveRequest: LeaveRequest | null;
  /** Scope of the screen: the button is `<scope>.leave_button`. */
  scope: string;
  successors: SuccessorItem[];
  onAskLeave: (request: LeaveRequest) => void;
  onCancel: () => void;
  onChoose: () => void;
}

/** Leaving the group; its only admin first chooses, in place of the button, who comes next. */
export const LeaveSection = (props: LeaveSectionProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  const handlePressLeave = () => {
    if (props.leaveRequest === null) {
      props.onChoose();
    } else {
      props.onAskLeave(props.leaveRequest);
    }
  };

  const renderSuccessor = (successor: SuccessorItem, index: number) => (
    <Pressable
      accessibilityLabel={FR.group.nameSuccessor(successor.name)}
      accessibilityRole="button"
      key={successor.id}
      onPress={() => props.onAskLeave(successor.request)}
      style={[styles.successorContainer, index > 0 && styles.separator]}
      testID={`${props.scope}.successor_${successor.id}_item`}
    >
      <Avatar initial={successor.initial} name={successor.name} tone={AvatarTone.ACCENT} />
      <Text numberOfLines={1} style={styles.name}>
        {successor.name}
      </Text>
    </Pressable>
  );

  if (props.isChoosing && props.leaveRequest === null) {
    return (
      <View style={styles.container} testID={`${props.scope}.successors`}>
        <Text accessibilityRole="header" style={styles.title}>
          {FR.group.successorTitle}
        </Text>
        <Text style={styles.hint}>{FR.group.successorHint}</Text>
        <View style={styles.listContainer}>{props.successors.map(renderSuccessor)}</View>
        <Button
          label={FR.group.cancelLeave}
          onPress={props.onCancel}
          testID={`${props.scope}.leave_cancel_button`}
          variant={ButtonVariant.TEXT}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {props.error !== null && (
        <ActionErrorBanner message={props.error} testID={`${props.scope}.leave_error_banner`} />
      )}
      <Button
        isLoading={props.isLeaving}
        label={FR.group.leave}
        onPress={handlePressLeave}
        testID={`${props.scope}.leave_button`}
        variant={ButtonVariant.DANGER}
      />
    </View>
  );
};
