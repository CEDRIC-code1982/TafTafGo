import { fireEvent, render, screen } from '@testing-library/react-native';
import { View } from 'react-native';

import { OnboardingLayout } from '@/features/onboarding/components/OnboardingLayout';

describe('OnboardingLayout', () => {
  it('frames the form of a step under its title', async () => {
    await render(
      <OnboardingLayout scope="test" title="Rejoins ton équipage">
        <View testID="test.form" />
      </OnboardingLayout>,
    );

    expect(screen.getByTestId('test.screen')).toBeTruthy();
    expect(screen.getByTestId('test.title')).toHaveTextContent('Rejoins ton équipage');
    expect(screen.getByTestId('test.form')).toBeTruthy();
    expect(screen.queryByTestId('test.close_button')).toBeNull();
  });

  it('closes the modal it is shown in', async () => {
    const onClose = jest.fn();
    await render(
      <OnboardingLayout onClose={onClose} scope="test" title="Rejoins un autre groupe">
        <View testID="test.form" />
      </OnboardingLayout>,
    );

    await fireEvent.press(screen.getByTestId('test.close_button'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
