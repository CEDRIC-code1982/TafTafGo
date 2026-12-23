import { fireEvent, render, screen } from '@testing-library/react-native';

import { CloseButton } from '@/components/CloseButton';
import { FR } from '@/locales';

describe('CloseButton', () => {
  it('closes, and says so to a screen reader', async () => {
    const onPress = jest.fn();
    await render(<CloseButton onPress={onPress} testID="test.close_button" />);

    await fireEvent.press(screen.getByTestId('test.close_button'));

    expect(screen.getByTestId('test.close_button')).toHaveProp(
      'accessibilityLabel',
      FR.common.close,
    );
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
