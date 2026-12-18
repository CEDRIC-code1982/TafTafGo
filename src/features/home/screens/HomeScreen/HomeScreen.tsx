import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';

const SCOPE = 'home';

export const HomeScreen = () => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.screen`}>
      <Text style={styles.title}>{FR.home.title}</Text>
      <Text style={styles.subtitle}>{FR.home.subtitle}</Text>
      <StatusBar style="auto" />
    </View>
  );
};
