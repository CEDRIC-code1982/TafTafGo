import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';

const SCOPE = 'config_error';

interface ConfigErrorScreenProps {
  issues?: string[];
}

/** Shown when the build was made without a valid configuration (see src/core/env). */
export const ConfigErrorScreen = (props: ConfigErrorScreenProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const issues = props.issues ?? [];

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.screen`}>
      <Text style={styles.title}>{FR.startup.configErrorTitle}</Text>
      <Text style={styles.text}>{FR.startup.configErrorHint}</Text>
      <View testID={`${SCOPE}.issue_list`}>
        {issues.map((issue) => (
          <Text key={issue} style={styles.text}>
            {issue}
          </Text>
        ))}
      </View>
    </View>
  );
};
