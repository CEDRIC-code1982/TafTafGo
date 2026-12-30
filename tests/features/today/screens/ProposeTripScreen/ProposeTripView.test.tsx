import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { ProposeTripView } from '@/features/today/screens/ProposeTripScreen/ProposeTripView';
import { WorkWeekId } from '@taftafgo/domain/types';

type ProposeTripViewProps = ComponentProps<typeof ProposeTripView>;

/** Picks a time with the wheels of the iPhone, the platform the tests run on. */
const pickTime = async (field: string, hour: number, minute: number) => {
  const testID = `propose_trip.${field}`;
  const timestamp = new Date(2026, 0, 15, hour, minute).getTime();
  await fireEvent.press(screen.getByTestId(`${testID}_button`));
  await fireEvent(screen.getByTestId(`${testID}_sheet_picker`), 'change', {
    nativeEvent: { timestamp },
  });
  await fireEvent.press(screen.getByTestId(`${testID}_sheet_ok_button`));
};

const aViewModel = (overrides: Partial<ProposeTripViewProps> = {}): ProposeTripViewProps => ({
  isEditing: false,
  isPriceLocked: false,
  timesNotice: null,
  cancelWarning: 'Personne n’est encore monté dans ta voiture.',
  isCancelling: false,
  onCancelTrip: jest.fn(),
  weeks: [],
  onSelectWeek: jest.fn(),
  days: [
    {
      id: '2026-12-14',
      weekdayLabel: 'lun',
      dayNumber: '14',
      accessibilityLabel: 'Lundi 14 décembre',
      isPast: true,
      isSelected: false,
    },
    {
      id: '2026-12-15',
      weekdayLabel: 'mar',
      dayNumber: '15',
      accessibilityLabel: 'Mardi 15 décembre',
      isPast: false,
      isSelected: true,
    },
  ],
  groups: [],
  departureTime: '08:00',
  returnTime: '18:00',
  seats: 3,
  isFewerSeatsDisabled: false,
  isMoreSeatsDisabled: false,
  price: '',
  preview: undefined,
  returnTimeError: undefined,
  priceError: undefined,
  submitError: null,
  isSubmitDisabled: false,
  isSubmitting: false,
  onSelectDay: jest.fn(),
  onSelectGroup: jest.fn(),
  onChangeDepartureTime: jest.fn(),
  onChangeReturnTime: jest.fn(),
  onFewerSeats: jest.fn(),
  onMoreSeats: jest.fn(),
  onChangePrice: jest.fn(),
  onSubmit: jest.fn(),
  onClose: jest.fn(),
  ...overrides,
});

describe('ProposeTripView', () => {
  it('lets the driver switch between two weeks, and hides the choice when one is left', async () => {
    const viewModel = aViewModel({
      weeks: [
        { id: WorkWeekId.CURRENT, label: 'Cette semaine', isSelected: true },
        { id: WorkWeekId.NEXT, label: 'Semaine prochaine', isSelected: false },
      ],
    });
    await render(<ProposeTripView {...viewModel} />);

    await fireEvent.press(screen.getByTestId('propose_trip.week_next'));

    expect(viewModel.onSelectWeek).toHaveBeenCalledWith(WorkWeekId.NEXT);

    await screen.rerender(<ProposeTripView {...aViewModel()} />);

    expect(screen.queryByTestId('propose_trip.week_current')).toBeNull();
  });

  it('shows the form filled with its defaults, without a group to pick from', async () => {
    await render(<ProposeTripView {...aViewModel()} />);

    expect(screen.getByTestId('propose_trip.screen')).toBeTruthy();
    expect(screen.getByTestId('propose_trip.day_2026-12-15')).toHaveTextContent(/mar.*15/);
    expect(screen.getByTestId('propose_trip.departure_time_button')).toHaveTextContent('08:00');
    expect(screen.getByTestId('propose_trip.return_time_button')).toHaveTextContent('18:00');
    expect(screen.getByTestId('propose_trip.seats')).toHaveTextContent('3');
    expect(screen.queryByTestId('propose_trip.group_group-1')).toBeNull();
    expect(screen.queryByTestId('propose_trip.preview')).toBeNull();
    expect(screen.queryByTestId('propose_trip.error_banner')).toBeNull();
    expect(screen.getByTestId('propose_trip.title')).toHaveTextContent('Je conduis');
    expect(screen.getByTestId('propose_trip.submit_button')).toHaveTextContent(
      'Proposer ma voiture',
    );
    expect(screen.queryByTestId('propose_trip.fixed_day_note')).toBeNull();
    expect(screen.queryByTestId('propose_trip.cancel_trip_button')).toBeNull();
  });

  it('saves or cancels the trip the driver already offered', async () => {
    const viewModel = aViewModel({
      isEditing: true,
      groups: [{ id: 'group-1', name: 'Les Lève-tôt', isSelected: true }],
      price: '8,00',
    });
    await render(<ProposeTripView {...viewModel} />);

    expect(screen.getByTestId('propose_trip.title')).toHaveTextContent('Modifier mon trajet');
    expect(screen.getByTestId('propose_trip.fixed_day_note')).toHaveTextContent(
      'Pour changer de jour ou de groupe, annule ce trajet puis propose-en un autre.',
    );
    await fireEvent.press(screen.getByTestId('propose_trip.group_group-1'));
    expect(viewModel.onSelectGroup).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Enregistrer'));
    expect(viewModel.onSubmit).toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('propose_trip.cancel_trip_button'));
    expect(viewModel.onCancelTrip).toHaveBeenCalled();
  });

  it('locks the price and says whom to warn once passengers are aboard', async () => {
    await render(
      <ProposeTripView
        {...aViewModel({
          isEditing: true,
          isPriceLocked: true,
          price: '8,00',
          timesNotice: 'Préviens Claire et Paul.',
        })}
      />,
    );

    expect(screen.getByTestId('propose_trip.price_input').props.editable).toBe(false);
    expect(screen.getByText('Le prix ne change plus : quelqu’un est déjà monté.')).toBeTruthy();
    expect(screen.getByTestId('propose_trip.times_notice_banner')).toHaveTextContent(
      'Préviens Claire et Paul.',
    );
  });

  it('spins the cancel button and locks the form while the trip is cancelled', async () => {
    const viewModel = aViewModel({ isEditing: true, isCancelling: true });
    await render(<ProposeTripView {...viewModel} />);

    expect(screen.getByTestId('propose_trip.cancel_trip_button.spinner')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('propose_trip.submit_button'));
    await fireEvent.press(screen.getByTestId('propose_trip.day_2026-12-15'));

    expect(viewModel.onSubmit).not.toHaveBeenCalled();
    expect(viewModel.onSelectDay).not.toHaveBeenCalled();
  });

  it('hands every change to its ViewModel', async () => {
    const viewModel = aViewModel({
      groups: [
        { id: 'group-1', name: 'Les Lève-tôt', isSelected: true },
        { id: 'group-2', name: 'Les Couche-tard', isSelected: false },
      ],
    });
    await render(<ProposeTripView {...viewModel} />);

    await fireEvent.press(screen.getByTestId('propose_trip.day_2026-12-15'));
    await fireEvent.press(screen.getByTestId('propose_trip.group_group-2'));
    await pickTime('departure_time', 7, 30);
    await pickTime('return_time', 17, 0);
    await fireEvent.press(screen.getByTestId('propose_trip.fewer_seats_button'));
    await fireEvent.press(screen.getByTestId('propose_trip.more_seats_button'));
    await fireEvent.changeText(screen.getByTestId('propose_trip.price_input'), '8');
    await fireEvent.press(screen.getByTestId('propose_trip.submit_button'));
    await fireEvent.press(screen.getByTestId('propose_trip.close_button'));

    expect(viewModel.onSelectDay).toHaveBeenCalledWith('2026-12-15');
    expect(viewModel.onSelectGroup).toHaveBeenCalledWith('group-2');
    expect(viewModel.onChangeDepartureTime).toHaveBeenCalledWith('07:30');
    expect(viewModel.onChangeReturnTime).toHaveBeenCalledWith('17:00');
    expect(viewModel.onFewerSeats).toHaveBeenCalled();
    expect(viewModel.onMoreSeats).toHaveBeenCalled();
    expect(viewModel.onChangePrice).toHaveBeenCalledWith('8');
    expect(viewModel.onSubmit).toHaveBeenCalled();
    expect(viewModel.onClose).toHaveBeenCalled();
  });

  it('does not pick a day gone by', async () => {
    const viewModel = aViewModel();
    await render(<ProposeTripView {...viewModel} />);

    await fireEvent.press(screen.getByTestId('propose_trip.day_2026-12-14'));

    expect(viewModel.onSelectDay).not.toHaveBeenCalled();
  });

  it('stops the seats at their bounds', async () => {
    const viewModel = aViewModel({ seats: 1, isFewerSeatsDisabled: true });
    await render(<ProposeTripView {...viewModel} />);

    await fireEvent.press(screen.getByTestId('propose_trip.fewer_seats_button'));

    expect(viewModel.onFewerSeats).not.toHaveBeenCalled();
  });

  it('shows the split of a full car once the price reads as one', async () => {
    await render(
      <ProposeTripView
        {...aViewModel({
          price: '8',
          preview: { lead: '8,00 € ÷ 4 = ', emphasis: '2,00 € chacun', tail: ', toi compris' },
        })}
      />,
    );

    expect(screen.getByTestId('propose_trip.preview')).toHaveTextContent(
      /Si la voiture est pleine.*8,00 € ÷ 4 = 2,00 € chacun, toi compris/,
    );
  });

  it('shows each field error under its field', async () => {
    await render(
      <ProposeTripView
        {...aViewModel({
          returnTimeError: 'Le retour se fait après le départ, le même jour.',
          priceError: 'Indique le prix de l’aller-retour.',
        })}
      />,
    );

    expect(screen.getByTestId('propose_trip.return_time_error')).toHaveTextContent(
      'Le retour se fait après le départ, le même jour.',
    );
    expect(screen.getByTestId('propose_trip.price_error')).toHaveTextContent(
      'Indique le prix de l’aller-retour.',
    );
  });

  it('shows why the server refused the trip in a banner', async () => {
    await render(
      <ProposeTripView {...aViewModel({ submitError: 'Tu conduis déjà ce jour-là.' })} />,
    );

    expect(screen.getByTestId('propose_trip.error_banner')).toHaveTextContent(
      'Tu conduis déjà ce jour-là.',
    );
  });

  it('spins its button and locks the form while the trip is sent', async () => {
    const viewModel = aViewModel({ isSubmitting: true });
    await render(<ProposeTripView {...viewModel} />);

    expect(screen.getByTestId('propose_trip.submit_button.spinner')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('propose_trip.day_2026-12-15'));
    await fireEvent.press(screen.getByTestId('propose_trip.more_seats_button'));
    expect(viewModel.onSelectDay).not.toHaveBeenCalled();
    expect(viewModel.onMoreSeats).not.toHaveBeenCalled();
  });
});
