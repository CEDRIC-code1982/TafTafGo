import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../../../../../core/theme';
import { TripCard } from '../../../../components/TripCard';
import type { TripSection } from '../../types';

interface TodaySectionProps {
  /** Scope of the screen: the section is `<scope>.section_<id>`. */
  scope: string;
  section: TripSection;
  pendingTripId: string | null;
  onJoin: (tripId: string) => void;
  onLeave: (tripId: string) => void;
  onEdit: (tripId: string) => void;
  onValidate: (tripId: string) => void;
}

/** A list of cars, under its title when it has one: those of a group, or the trips gone by. */
export const TodaySection = (props: TodaySectionProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View style={styles.mainContainer} testID={`${props.scope}.section_${props.section.id}`}>
      {props.section.title !== null && (
        <Text accessibilityRole="header" style={styles.title}>
          {props.section.title}
        </Text>
      )}
      {props.section.trips.map((item) => (
        <TripCard
          isPending={props.pendingTripId === item.id}
          item={item}
          key={item.id}
          onEdit={() => props.onEdit(item.id)}
          onJoin={() => props.onJoin(item.id)}
          onLeave={() => props.onLeave(item.id)}
          onValidate={() => props.onValidate(item.id)}
          scope={props.scope}
        />
      ))}
    </View>
  );
};
