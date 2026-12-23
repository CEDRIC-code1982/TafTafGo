import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { toTypicalDayItems } from '@/features/week/screens/TypicalWeekScreen/helper';
import { TypicalWeekView } from '@/features/week/screens/TypicalWeekScreen/TypicalWeekView';
import { ScreenStatus } from '@/types/screenState';
import { DayStatus } from '@taftafgo/domain/types';

type Props = ComponentProps<typeof TypicalWeekView>;

const aViewModel = (overrides: Partial<Props> = {}): Props => ({
  state: {
    status: ScreenStatus.READY,
    data: toTypicalDayItems([DayStatus.DRIVER, null, null, null, null]),
  },
  submitError: null,
  isSubmitDisabled: false,
  isSubmitting: false,
  onSelectStatus: jest.fn(),
  onSubmit: jest.fn(),
  onClose: jest.fn(),
  ...overrides,
});

describe('TypicalWeekView', () => {
  it('shows a skeleton while the week loads, and saves nothing yet', async () => {
    const onSubmit = jest.fn();
    await render(
      <TypicalWeekView
        {...aViewModel({
          state: { status: ScreenStatus.LOADING },
          isSubmitDisabled: true,
          onSubmit,
        })}
      />,
    );

    expect(screen.getByTestId('typical_week.skeleton')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('typical_week.submit_button'));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows the choice of each day, and gives the one picked with its day', async () => {
    const onSelectStatus = jest.fn();
    await render(<TypicalWeekView {...aViewModel({ onSelectStatus })} />);

    expect(screen.getByTestId('typical_week.day_1.driver_button')).toBeChecked();
    expect(screen.getByTestId('typical_week.day_5.driver_button')).not.toBeChecked();
    await fireEvent.press(screen.getByTestId('typical_week.day_5.remote_button'));

    expect(onSelectStatus).toHaveBeenCalledWith(5, DayStatus.REMOTE);
  });

  it('saves the week', async () => {
    const onSubmit = jest.fn();
    await render(<TypicalWeekView {...aViewModel({ onSubmit })} />);

    await fireEvent.press(screen.getByTestId('typical_week.submit_button'));

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('shows why the week was not saved', async () => {
    await render(<TypicalWeekView {...aViewModel({ submitError: 'Pas de réseau.' })} />);

    expect(screen.getByTestId('typical_week.submit_error_banner')).toHaveTextContent(
      'Pas de réseau.',
    );
  });

  it('closes', async () => {
    const onClose = jest.fn();
    await render(<TypicalWeekView {...aViewModel({ onClose })} />);

    await fireEvent.press(screen.getByTestId('typical_week.close_button'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
