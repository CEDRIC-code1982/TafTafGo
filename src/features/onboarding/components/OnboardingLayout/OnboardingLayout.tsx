import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { getStyles } from './styles';
import { CloseButton } from '../../../../components/CloseButton';
import { useTheme } from '../../../../core/theme';

// Android resizes the window for the keyboard on its own; iOS needs the form pushed up.
const KEYBOARD_BEHAVIOR = Platform.OS === 'ios' ? 'padding' : undefined;

interface OnboardingLayoutProps {
  /** Scope of the screen: its root is `<scope>.screen`. */
  scope: string;
  title: string;
  text?: string;
  children: ReactNode;
  /** Closes the modal the screen is shown in; without it, there is no `<scope>.close_button`. */
  onClose?: () => void;
}

/**
 * Frame of the screens that set up an account (design/screens/RejoindreGroupe.html): a title,
 * a line of text, then the form, scrolled above the keyboard. In a modal, a cross closes it.
 */
export const OnboardingLayout = (props: OnboardingLayoutProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <KeyboardAvoidingView
      behavior={KEYBOARD_BEHAVIOR}
      style={styles.mainContainer}
      testID={`${props.scope}.screen`}
    >
      <ScrollView
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.introContainer}>
          <View style={styles.titleContainer}>
            <Text accessibilityRole="header" style={styles.title} testID={`${props.scope}.title`}>
              {props.title}
            </Text>
            {props.onClose !== undefined && (
              <CloseButton onPress={props.onClose} testID={`${props.scope}.close_button`} />
            )}
          </View>
          {props.text !== undefined && <Text style={styles.text}>{props.text}</Text>}
        </View>
        {props.children}
      </ScrollView>
      <StatusBar style="auto" />
    </KeyboardAvoidingView>
  );
};
