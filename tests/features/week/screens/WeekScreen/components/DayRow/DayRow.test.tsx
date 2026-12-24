import { fireEvent, render, screen } from '@testing-library/react-native';

import { aLocalDate } from '../../../../../../utils/fakeServices';
import { ChipVariant } from '@/components/Chip';
import { DayRow } from '@/features/week/screens/WeekScreen/components/DayRow';
import { DayActionKind, type DayRowItem } from '@/features/week/screens/WeekScreen/types';

const aDay = (overrides: Partial<DayRowItem> = {}): DayRowItem => ({
  date: aLocalDate('2026-12-18'),
  weekday: 'ven.',
  dayNumber: '18',
  accessibilityLabel: 'Vendredi 18 décembre, À préciser',
  isToday: false,
  isPast: false,
  title: 'À préciser',
  detail: null,
  chip: null,
  action: null,
  ...overrides,
});

const renderRow = async (overrides: Partial<DayRowItem> = {}) => {
  const onOpen = jest.fn();
  const onPropose = jest.fn();
  await render(<DayRow day={aDay(overrides)} onOpen={onOpen} onPropose={onPropose} scope="week" />);

  return { onOpen, onPropose };
};

const ROW = 'week.day_2026-12-18';

describe('DayRow', () => {
  it('opens the day when pressed', async () => {
    const { onOpen } = await renderRow();

    await fireEvent.press(screen.getByTestId(ROW));

    expect(onOpen).toHaveBeenCalledWith('2026-12-18');
  });

  it('shows the title alone when there is nothing more to say', async () => {
    await renderRow();

    expect(screen.getByTestId(`${ROW}.title`)).toHaveTextContent('À préciser');
    expect(screen.queryByTestId(`${ROW}.detail`)).toBeNull();
    expect(screen.queryByTestId(`${ROW}.chip`)).toBeNull();
  });

  it('shows the detail and the role in the trip', async () => {
    await renderRow({
      detail: '1 inscrit sur 3 places',
      chip: { label: 'Conducteur', variant: ChipVariant.DRIVER },
    });

    expect(screen.getByTestId(`${ROW}.detail`)).toHaveTextContent('1 inscrit sur 3 places');
    expect(screen.getByTestId(`${ROW}.chip`)).toBeTruthy();
  });

  it('proposes a trip that day', async () => {
    const { onOpen, onPropose } = await renderRow({
      action: { kind: DayActionKind.PROPOSE, label: 'Proposer', accessibilityLabel: 'Proposer' },
    });

    await fireEvent.press(screen.getByTestId(`${ROW}.propose_button`));

    expect(onPropose).toHaveBeenCalledWith('2026-12-18');
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('opens the day to choose a car', async () => {
    const { onOpen, onPropose } = await renderRow({
      action: { kind: DayActionKind.CHOOSE, label: 'Choisir', accessibilityLabel: 'Choisir' },
    });

    await fireEvent.press(screen.getByTestId(`${ROW}.choose_button`));

    expect(onOpen).toHaveBeenCalledWith('2026-12-18');
    expect(onPropose).not.toHaveBeenCalled();
  });

  it('does not open a past day', async () => {
    const { onOpen } = await renderRow({ isPast: true });

    await fireEvent.press(screen.getByTestId(ROW));

    expect(onOpen).not.toHaveBeenCalled();
  });
});
