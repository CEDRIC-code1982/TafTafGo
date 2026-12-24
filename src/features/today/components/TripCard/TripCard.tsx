import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { TripAction, type TripCardItem } from './types';
import { Avatar, AvatarSize, AvatarTone } from '../../../../components/Avatar';
import { Button, ButtonVariant } from '../../../../components/Button';
import { Chip } from '../../../../components/Chip';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';

interface TripCardProps {
  /** Scope of the screen: the card is `<scope>.trip_<id>`, its parts are under it. */
  scope: string;
  item: TripCardItem;
  /** The action of this card is under way: its button spins. */
  isPending: boolean;
  onJoin: () => void;
  onLeave: () => void;
  onEdit: () => void;
  /** « Valider » or « Corriger »: both open the list of who rode. */
  onValidate: () => void;
}

/**
 * The button of a card: « Monter » on a car with a free seat, « Me retirer » on the one I ride in,
 * « Modifier » on the one I drive, then « Valider » once it has left and « Corriger » once
 * validated. Here the scope is the card's.
 */
const TripCardAction = (props: TripCardProps) => {
  if (props.item.action === TripAction.JOIN) {
    return (
      <Button
        accessibilityLabel={props.item.actionLabel}
        isLoading={props.isPending}
        label={FR.today.join}
        onPress={props.onJoin}
        testID={`${props.scope}.join_button`}
        variant={ButtonVariant.TONAL}
      />
    );
  }
  if (props.item.action === TripAction.LEAVE) {
    return (
      <Button
        accessibilityLabel={props.item.actionLabel}
        isLoading={props.isPending}
        label={FR.today.leave}
        onPress={props.onLeave}
        testID={`${props.scope}.leave_button`}
        variant={ButtonVariant.DANGER}
      />
    );
  }
  if (props.item.action === TripAction.EDIT) {
    return (
      <Button
        accessibilityLabel={props.item.actionLabel}
        label={FR.today.edit}
        onPress={props.onEdit}
        testID={`${props.scope}.edit_button`}
        variant={ButtonVariant.TEXT}
      />
    );
  }
  if (props.item.action === TripAction.VALIDATE) {
    return (
      <Button
        accessibilityLabel={props.item.actionLabel}
        label={FR.today.validate}
        onPress={props.onValidate}
        testID={`${props.scope}.validate_button`}
        variant={ButtonVariant.TONAL}
      />
    );
  }
  if (props.item.action === TripAction.CORRECT) {
    return (
      <Button
        accessibilityLabel={props.item.actionLabel}
        label={FR.today.correct}
        onPress={props.onValidate}
        testID={`${props.scope}.correct_button`}
        variant={ButtonVariant.TEXT}
      />
    );
  }

  return null;
};

/** The car of a trip: who drives, when, who rides, what it costs (design/components/TripCard.md). */
export const TripCard = (props: TripCardProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const item = props.item;
  const cardScope = `${props.scope}.trip_${item.id}`;
  const freeSeatKeys = Array.from({ length: item.freeSeatCount }, (_, i) => `seat_${i}`);

  const renderSeats = () => (
    <View style={styles.seats}>
      {item.passengers.map((passenger) => (
        <Avatar
          initial={passenger.initial}
          key={passenger.id}
          name={passenger.name}
          testID={`${cardScope}.passenger_${passenger.id}`}
        />
      ))}
      {freeSeatKeys.map((key) => (
        <View key={key} style={styles.freeSeat} />
      ))}
      {item.seatsLabel !== null && (
        <Text style={styles.seatsLabel} testID={`${cardScope}.seats_label`}>
          {item.seatsLabel}
        </Text>
      )}
    </View>
  );

  return (
    <View style={[styles.card, item.isMine && styles.selected]} testID={cardScope}>
      <View style={styles.header}>
        <View style={styles.driver}>
          <Avatar
            initial={item.driver.initial}
            name={item.driver.name}
            size={AvatarSize.LARGE}
            tone={item.isMine ? AvatarTone.PRIMARY : AvatarTone.INVERSE}
          />
          <View style={styles.driverText}>
            <Text style={styles.title} testID={`${cardScope}.title`}>
              {item.title}
            </Text>
            <Text style={styles.times}>{item.times}</Text>
          </View>
        </View>
        {item.chip !== null && (
          <Chip label={item.chip.label} testID={`${cardScope}.chip`} variant={item.chip.variant} />
        )}
      </View>
      {(item.passengers.length > 0 || item.seatsLabel !== null) && renderSeats()}
      <View style={styles.footer}>
        <Text style={styles.cost} testID={`${cardScope}.cost`}>
          {item.cost.text}
          {item.cost.emphasis !== undefined && (
            <Text style={styles.costEmphasis}>{item.cost.emphasis}</Text>
          )}
        </Text>
        <TripCardAction
          isPending={props.isPending}
          item={item}
          onEdit={props.onEdit}
          onJoin={props.onJoin}
          onLeave={props.onLeave}
          onValidate={props.onValidate}
          scope={cardScope}
        />
      </View>
      {item.hint !== null && (
        <Text style={styles.hint} testID={`${cardScope}.hint`}>
          {item.hint}
        </Text>
      )}
    </View>
  );
};
