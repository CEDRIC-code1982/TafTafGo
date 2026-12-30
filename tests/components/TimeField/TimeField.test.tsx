import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard, Platform } from 'react-native';

import { TimeField } from '@/components/TimeField';

const BUTTON = 'form.departure_time_button';
const SHEET = 'form.departure_time_sheet';
const PICKED_EVENT = { nativeEvent: { timestamp: new Date(2026, 0, 15, 7, 25).getTime() } };

const renderTimeField = async (props: Partial<Parameters<typeof TimeField>[0]> = {}) => {
  const onChange = jest.fn();
  await render(
    <TimeField
      label="Départ"
      onChange={onChange}
      testID="form.departure_time"
      value="08:03"
      {...props}
    />,
  );

  return { onChange };
};

describe('TimeField', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows its label and its time, and reads both out', async () => {
    await renderTimeField();

    expect(screen.getByText('Départ')).toBeTruthy();
    expect(screen.getByTestId(BUTTON)).toHaveTextContent('08:03');
    expect(screen.getByRole('button', { name: 'Départ' })).toHaveAccessibilityValue({
      text: '08:03',
    });
    expect(screen.queryByTestId(SHEET)).toBeNull();
    expect(screen.queryByTestId('form.departure_time_error')).toBeNull();
  });

  it('shows its error', async () => {
    await renderTimeField({ error: 'Le retour se fait après le départ.' });

    expect(screen.getByTestId('form.departure_time_error')).toHaveTextContent(
      'Le retour se fait après le départ.',
    );
  });

  it('opens nothing while disabled', async () => {
    await renderTimeField({ isDisabled: true });

    await fireEvent.press(screen.getByTestId(BUTTON));

    expect(screen.getByTestId(BUTTON)).toBeDisabled();
    expect(screen.queryByTestId(SHEET)).toBeNull();
  });

  describe('on iPhone', () => {
    it('opens the wheels on the time shown, on 24 hours, with the keyboard put away', async () => {
      const dismissKeyboard = jest.spyOn(Keyboard, 'dismiss');
      await renderTimeField();

      await fireEvent.press(screen.getByTestId(BUTTON));

      const picker = screen.getByTestId(`${SHEET}_picker`);
      expect(dismissKeyboard).toHaveBeenCalled();
      expect(picker).toHaveProp('date', new Date(2026, 0, 15, 8, 3).getTime());
      expect(picker).toHaveProp('locale', 'fr-FR');
      expect(picker).toHaveProp('mode', 'time');
      expect(picker).toHaveProp('displayIOS', 'spinner');
      expect(picker).toHaveProp('themeVariant', 'light');
    });

    it('hands the time over on « OK » only', async () => {
      const { onChange } = await renderTimeField();
      await fireEvent.press(screen.getByTestId(BUTTON));

      await fireEvent(screen.getByTestId(`${SHEET}_picker`), 'change', PICKED_EVENT);
      expect(onChange).not.toHaveBeenCalled();
      await fireEvent.press(screen.getByTestId(`${SHEET}_ok_button`));

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith('07:25');
      expect(screen.queryByTestId(SHEET)).toBeNull();
    });

    it.each(['cancel_button', 'backdrop'])('keeps the former time on %s', async (element) => {
      const { onChange } = await renderTimeField();
      await fireEvent.press(screen.getByTestId(BUTTON));
      await fireEvent(screen.getByTestId(`${SHEET}_picker`), 'change', PICKED_EVENT);

      // The backdrop is hidden from screen readers, which leave the sheet with the button.
      await fireEvent.press(
        screen.getByTestId(`${SHEET}_${element}`, { includeHiddenElements: true }),
      );

      expect(onChange).not.toHaveBeenCalled();
      expect(screen.queryByTestId(SHEET)).toBeNull();

      await fireEvent.press(screen.getByTestId(BUTTON));
      expect(screen.getByTestId(`${SHEET}_picker`)).toHaveProp(
        'date',
        new Date(2026, 0, 15, 8, 3).getTime(),
      );
    });
  });

  describe('on Android', () => {
    beforeEach(() => {
      jest.replaceProperty(Platform, 'OS', 'android');
    });

    it('opens the clock dialog and hands over the time validated', async () => {
      const open = jest.spyOn(DateTimePickerAndroid, 'open').mockImplementation(() => undefined);
      const { onChange } = await renderTimeField();

      await fireEvent.press(screen.getByTestId(BUTTON));

      expect(screen.queryByTestId(SHEET)).toBeNull();
      expect(open).toHaveBeenCalledTimes(1);
      const options = open.mock.calls[0]?.[0];
      expect(options).toMatchObject({
        is24Hour: true,
        mode: 'time',
        negativeButton: { label: 'Annuler' },
        positiveButton: { label: 'OK' },
        value: new Date(2026, 0, 15, 8, 3),
      });
      expect(onChange).not.toHaveBeenCalled();

      options?.onValueChange?.(
        { nativeEvent: { timestamp: 0, utcOffset: 0 } },
        new Date(2026, 0, 15, 17, 5),
      );
      expect(onChange).toHaveBeenCalledWith('17:05');
    });
  });
});
