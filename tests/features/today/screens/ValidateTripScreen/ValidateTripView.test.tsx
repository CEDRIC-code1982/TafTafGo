import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import type { ValidateTripContent } from '@/features/today/screens/ValidateTripScreen/types';
import { ValidateTripView } from '@/features/today/screens/ValidateTripScreen/ValidateTripView';
import { FR } from '@/locales';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode } from '@taftafgo/domain/types';

type ValidateTripViewProps = ComponentProps<typeof ValidateTripView>;

const CONTENT: ValidateTripContent = {
  sectionTitle: FR.validateTrip.registered,
  driverInitial: 'S',
  attendees: [
    {
      id: 'claire',
      name: 'Claire',
      initial: 'C',
      isAboard: true,
      note: null,
      isDisabled: false,
    },
  ],
  isCarFull: false,
  split: { text: '8 ÷ 2 = ', emphasis: '4 chacun', explanation: 'Claire te doit 4.' },
};
const COLLEAGUES = {
  items: [{ id: 'zoe', name: 'Zoé', initial: 'Z', note: null, isDisabled: false }],
  notice: null,
};

const aViewModel = (overrides: Partial<ValidateTripViewProps> = {}): ValidateTripViewProps => ({
  overline: 'Vendredi 18 décembre · ta voiture',
  state: { status: ScreenStatus.READY, data: CONTENT },
  isCorrecting: false,
  isAloneConfirmationNeeded: false,
  colleagues: null,
  submitError: null,
  isSubmitting: false,
  isCancelling: false,
  onToggle: jest.fn(),
  onShowColleagues: jest.fn(),
  onAddColleague: jest.fn(),
  onSubmit: jest.fn(),
  onCancelTrip: jest.fn(),
  onClose: jest.fn(),
  ...overrides,
});

describe('ValidateTripView', () => {
  it('shows a placeholder while the trip loads', async () => {
    await render(<ValidateTripView {...aViewModel({ state: { status: ScreenStatus.LOADING } })} />);

    expect(screen.getByTestId('validate_trip.screen')).toBeTruthy();
    expect(screen.getByTestId('validate_trip.skeleton')).toBeTruthy();
    expect(screen.queryByTestId('validate_trip.submit_button')).toBeNull();
  });

  it('says so when the trip can no longer be validated', async () => {
    await render(<ValidateTripView {...aViewModel({ state: { status: ScreenStatus.EMPTY } })} />);

    expect(screen.getByTestId('validate_trip.empty')).toHaveTextContent(
      new RegExp(FR.validateTrip.emptyTitle),
    );
  });

  it('offers to try again when the trip could not be loaded', async () => {
    const retry = jest.fn();
    const state = {
      status: ScreenStatus.ERROR,
      error: { code: DomainErrorCode.UNEXPECTED },
      cache: null,
      retry,
    } as const;
    await render(<ValidateTripView {...aViewModel({ state })} />);

    await fireEvent.press(screen.getByTestId('validate_trip.retry_button'));

    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('shows the day, the people and the split', async () => {
    await render(<ValidateTripView {...aViewModel()} />);

    expect(screen.getByTestId('validate_trip.overline')).toHaveTextContent(
      'Vendredi 18 décembre · ta voiture',
    );
    expect(screen.getByTestId('validate_trip.passenger_claire')).toBeChecked();
    expect(screen.getByTestId('validate_trip.split')).toHaveTextContent(/Claire te doit 4\./);
    expect(screen.queryByTestId('validate_trip.car_full_note')).toBeNull();
    expect(screen.queryByTestId('validate_trip.action_error_banner')).toBeNull();
  });

  it('passes the actions of the driver on', async () => {
    const props = aViewModel();
    await render(<ValidateTripView {...props} />);

    await fireEvent.press(screen.getByTestId('validate_trip.passenger_claire'));
    await fireEvent.press(screen.getByTestId('validate_trip.show_colleagues_button'));
    await fireEvent.press(screen.getByTestId('validate_trip.submit_button'));
    await fireEvent.press(screen.getByTestId('validate_trip.not_held_button'));
    await fireEvent.press(screen.getByTestId('validate_trip.close_button'));

    expect(props.onToggle).toHaveBeenCalledWith('claire');
    expect(props.onShowColleagues).toHaveBeenCalledTimes(1);
    expect(props.onSubmit).toHaveBeenCalledTimes(1);
    expect(props.onCancelTrip).toHaveBeenCalledTimes(1);
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('replaces the button by the colleagues once asked for', async () => {
    const props = aViewModel({ colleagues: COLLEAGUES });
    await render(<ValidateTripView {...props} />);

    await fireEvent.press(screen.getByTestId('validate_trip.colleague_zoe'));

    expect(props.onAddColleague).toHaveBeenCalledWith('zoe');
    expect(screen.queryByTestId('validate_trip.show_colleagues_button')).toBeNull();
  });

  it('explains why nobody else gets in a full car', async () => {
    const state = { status: ScreenStatus.READY, data: { ...CONTENT, isCarFull: true } } as const;
    await render(<ValidateTripView {...aViewModel({ state })} />);

    expect(screen.getByTestId('validate_trip.car_full_note')).toHaveTextContent(
      FR.validateTrip.carFull,
    );
  });

  it('leaves the split out when there is none', async () => {
    const state = { status: ScreenStatus.READY, data: { ...CONTENT, split: null } } as const;
    await render(<ValidateTripView {...aViewModel({ state })} />);

    expect(screen.queryByTestId('validate_trip.split')).toBeNull();
  });

  it('corrects a validated trip, which can no longer be said not to have taken place', async () => {
    await render(<ValidateTripView {...aViewModel({ isCorrecting: true })} />);

    expect(screen.getByTestId('validate_trip.submit_button')).toHaveTextContent(
      FR.validateTrip.submitCorrection,
    );
    expect(screen.queryByTestId('validate_trip.not_held_button')).toBeNull();
  });

  it('tells why the server refused', async () => {
    const submitError = FR.validateTrip.monthClosed;
    await render(<ValidateTripView {...aViewModel({ submitError })} />);

    expect(screen.getByTestId('validate_trip.action_error_banner')).toHaveTextContent(submitError);
  });

  it.each([
    ['validated', { isSubmitting: true }],
    ['cancelled', { isCancelling: true }],
  ])('blocks the whole form while the trip is being %s', async (_change, overrides) => {
    await render(<ValidateTripView {...aViewModel({ colleagues: COLLEAGUES, ...overrides })} />);

    expect(screen.getByTestId('validate_trip.passenger_claire')).toBeDisabled();
    expect(screen.getByTestId('validate_trip.colleague_zoe')).toBeDisabled();
    expect(screen.getByTestId('validate_trip.submit_button')).toBeDisabled();
    expect(screen.getByTestId('validate_trip.not_held_button')).toBeDisabled();
  });
});
