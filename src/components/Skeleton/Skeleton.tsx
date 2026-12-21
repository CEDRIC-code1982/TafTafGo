import { View, type DimensionValue } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../core/theme';

interface SkeletonProps {
  width: DimensionValue;
  height: number;
  testID?: string;
}

/** Placeholder block shown where data is still loading (see design/screens/Etats.html). */
export const Skeleton = (props: SkeletonProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View
      style={[styles.block, { width: props.width, height: props.height }]}
      testID={props.testID}
    />
  );
};
