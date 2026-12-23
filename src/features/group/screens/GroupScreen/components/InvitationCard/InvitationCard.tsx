import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { Button, ButtonVariant } from '../../../../../../components/Button';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';
import type { InvitationContent } from '../../types';

interface InvitationCardProps {
  invitation: InvitationContent;
  /** Scope of the screen: the card is `<scope>.invitation`. */
  scope: string;
  /** Lets the user create a new code, for the admin only. */
  canRenew?: boolean;
  /** A new code is being created. */
  isRenewing?: boolean;
  onShare: () => void;
  /** Creates a code when none works any more. */
  onRenew: () => void;
  /** Asks to replace a code that still works. */
  onReplace: () => void;
}

/** The code to invite colleagues, to share while it works, and to renew for the admin. */
export const InvitationCard = (props: InvitationCardProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const invitation = props.invitation;
  const canRenew = props.canRenew === true;

  if (!invitation.isValid) {
    return (
      <View style={styles.card} testID={`${props.scope}.invitation`}>
        <Text style={styles.label}>{FR.invitation.codeLabel}</Text>
        <Text style={styles.expiredTitle}>{FR.invitation.expired}</Text>
        <Text style={styles.text}>{invitation.hint}</Text>
        {canRenew && (
          <Button
            isLoading={props.isRenewing}
            label={FR.invitation.renew}
            onPress={props.onRenew}
            testID={`${props.scope}.renew_button`}
            variant={ButtonVariant.ACCENT}
          />
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.card} testID={`${props.scope}.invitation`}>
        <Text style={styles.label}>{FR.invitation.codeLabel}</Text>
        <Text selectable style={styles.code} testID={`${props.scope}.code`}>
          {invitation.code}
        </Text>
        <Text style={styles.text}>{invitation.expiryLabel}</Text>
        <Button
          isDisabled={props.isRenewing}
          label={FR.invitation.share}
          onPress={props.onShare}
          testID={`${props.scope}.share_button`}
          variant={ButtonVariant.ACCENT}
        />
      </View>
      {canRenew && (
        <Button
          isLoading={props.isRenewing}
          label={FR.invitation.replace}
          onPress={props.onReplace}
          testID={`${props.scope}.replace_button`}
          variant={ButtonVariant.TEXT}
        />
      )}
    </View>
  );
};
