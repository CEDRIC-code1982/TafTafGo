import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { CloseButton } from '../../../../components/CloseButton';
import { useTheme } from '../../../../core/theme';

interface FormHeaderProps {
  title: string;
  /** Scope of the screen: the button is `<scope>.close_button`. */
  scope: string;
  /** A short line above the title, e.g. the day the form is about. */
  overline?: string;
  onClose: () => void;
}

/** The title of the form and its close button (design/screens/ProposerTrajet.html). */
export const FormHeader = (props: FormHeaderProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View style={styles.container}>
      <View style={styles.titleContainer}>
        {props.overline !== undefined && (
          <Text style={styles.overline} testID={`${props.scope}.overline`}>
            {props.overline}
          </Text>
        )}
        <Text accessibilityRole="header" style={styles.title} testID={`${props.scope}.title`}>
          {props.title}
        </Text>
      </View>
      <CloseButton onPress={props.onClose} testID={`${props.scope}.close_button`} />
    </View>
  );
};
