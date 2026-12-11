import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { LIGHT_THEME } from '../../../../core/theme';
import { FR } from '../../../../locales';

const SCOPE = 'home';

export const HomeScreen = () => {
  const styles = getStyles(LIGHT_THEME);

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.screen`}>
      <Text style={styles.title}>{FR.home.title}</Text>
      <Text style={styles.subtitle}>{FR.home.subtitle}</Text>
      <StatusBar style="auto" />
    </View>
  );
};
