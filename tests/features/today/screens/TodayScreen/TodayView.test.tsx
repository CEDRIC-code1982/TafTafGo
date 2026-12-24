import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { isValidElement, type ComponentProps } from 'react';
import type { RefreshControlProps } from 'react-native';

import { AFTER_DEPARTURE, BEFORE_DEPARTURE } from '../../../../utils/deviceTime';
import { aParticipant, aTripOverview } from '../../../../utils/tripFixtures';
import { toRecentSection, toTodayContent } from '@/features/today/screens/TodayScreen/helper';
import { TodayView } from '@/features/today/screens/TodayScreen/TodayView';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode, toGroupId, toTripId, type TripOverview } from '@taftafgo/domain/types';

type TodayViewProps = ComponentProps<typeof TodayView>;

const toContent = (trips: TripOverview[]) => toTodayContent(trips, BEFORE_DEPARTURE);

const aViewModel = (overrides: Partial<TodayViewProps> = {}): TodayViewProps => ({
  dayLabel: 'Vendredi 18 décembre',
  presenceLabel: null,
  state: { status: ScreenStatus.READY, data: toContent([aTripOverview()]) },
  unseatedNotice: null,
  recentSection: null,
  actionError: null,
  confirmation: null,
  pendingTripId: null,
  isRefreshing: false,
  onRefresh: jest.fn(),
  onJoin: jest.fn(),
  onLeave: jest.fn(),
  onEdit: jest.fn(),
  onValidate: jest.fn(),
  onPropose: jest.fn(),
  onDismissConfirmation: jest.fn(),
  ...overrides,
});

describe('TodayView', () => {
  it('shows the day and placeholder cards while the trips load', async () => {
    await render(<TodayView {...aViewModel({ state: { status: ScreenStatus.LOADING } })} />);

    expect(screen.getByTestId('today.screen')).toBeTruthy();
    expect(screen.getByTestId('today.day_label')).toHaveTextContent('Vendredi 18 décembre');
    expect(screen.getByTestId('today.trip_skeleton_first')).toBeTruthy();
    expect(screen.queryByTestId('today.list')).toBeNull();
  });

  it('leaves the day out until it is known', async () => {
    await render(
      <TodayView {...aViewModel({ dayLabel: null, state: { status: ScreenStatus.LOADING } })} />,
    );

    expect(screen.queryByTestId('today.day_label')).toBeNull();
  });

  it('says so when nobody drives today', async () => {
    await render(<TodayView {...aViewModel({ state: { status: ScreenStatus.EMPTY } })} />);

    expect(screen.getByTestId('today.empty')).toHaveTextContent(/Personne ne roule aujourd’hui/);
  });

  it.each<[string, TodayViewProps['state']]>([
    ['with cars', { status: ScreenStatus.READY, data: toContent([aTripOverview()]) }],
    ['without any car', { status: ScreenStatus.EMPTY }],
  ])('tells who is at the office and who has no seat, on a day %s', async (_day, state) => {
    const viewModel = aViewModel({
      presenceLabel: '7 collègues au bureau',
      state,
      unseatedNotice: 'Nora est au bureau mais n’a pas encore de place.',
    });
    await render(<TodayView {...viewModel} />);

    expect(screen.getByTestId('today.presence')).toHaveTextContent('7 collègues au bureau');
    expect(screen.getByTestId('today.unseated_banner')).toHaveTextContent(
      'Nora est au bureau mais n’a pas encore de place.',
    );
  });

  it('leaves the presence out when there is nothing to tell', async () => {
    await render(<TodayView {...aViewModel()} />);

    expect(screen.queryByTestId('today.presence')).toBeNull();
    expect(screen.queryByTestId('today.unseated_banner')).toBeNull();
  });

  it('offers to drive, from an empty day as from a day with cars', async () => {
    const emptyDay = aViewModel({ state: { status: ScreenStatus.EMPTY } });
    await render(<TodayView {...emptyDay} />);
    await fireEvent.press(screen.getByTestId('today.drive_button'));
    expect(emptyDay.onPropose).toHaveBeenCalledTimes(1);

    const dayWithCars = aViewModel();
    await render(<TodayView {...dayWithCars} />);
    await fireEvent.press(screen.getByTestId('today.drive_button'));
    expect(dayWithCars.onPropose).toHaveBeenCalledTimes(1);
  });

  it('confirms the trip just offered, until the user taps the banner', async () => {
    const viewModel = aViewModel({ confirmation: 'Trajet proposé pour lundi 21 décembre.' });
    await render(<TodayView {...viewModel} />);

    const banner = screen.getByTestId('today.confirmation_banner_button');
    expect(banner).toHaveTextContent('Trajet proposé pour lundi 21 décembre.');
    await fireEvent.press(banner);

    expect(viewModel.onDismissConfirmation).toHaveBeenCalled();
  });

  it('shows no confirmation when no trip was just offered', async () => {
    await render(<TodayView {...aViewModel()} />);

    expect(screen.queryByTestId('today.confirmation_banner_button')).toBeNull();
  });

  it('opens the trip the user drives', async () => {
    const trip = aTripOverview({ driver: aParticipant('me', 'Sam', true), isMeAboard: true });
    const viewModel = aViewModel({
      state: { status: ScreenStatus.READY, data: toContent([trip]) },
    });
    await render(<TodayView {...viewModel} />);

    await fireEvent.press(screen.getByTestId('today.trip_trip-1.edit_button'));

    expect(viewModel.onEdit).toHaveBeenCalledWith('trip-1');
  });

  it('keeps the last trips under a day without cars, and opens the one to validate', async () => {
    const trip = aTripOverview({ driver: aParticipant('me', 'Sam', true), isMeAboard: true });
    const viewModel = aViewModel({
      state: { status: ScreenStatus.EMPTY },
      recentSection: toRecentSection([trip], AFTER_DEPARTURE),
    });
    await render(<TodayView {...viewModel} />);

    expect(screen.getByTestId('today.empty')).toBeTruthy();
    expect(screen.getByTestId('today.section_recent')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('today.trip_trip-1.validate_button'));

    expect(viewModel.onValidate).toHaveBeenCalledWith('trip-1');
  });

  it('has no section for the last trips when there are none', async () => {
    await render(<TodayView {...aViewModel()} />);

    expect(screen.queryByTestId('today.section_recent')).toBeNull();
  });

  it('shows the cars of the day and gets the user in a car', async () => {
    const viewModel = aViewModel();
    await render(<TodayView {...viewModel} />);

    expect(screen.getByTestId('today.subtitle')).toHaveTextContent('1 voiture · 3 places libres');
    await fireEvent.press(screen.getByTestId('today.trip_trip-1.join_button'));

    expect(viewModel.onJoin).toHaveBeenCalledWith('trip-1');
  });

  it('gets the user out of their car', async () => {
    const trip = aTripOverview({ isMeAboard: true, freeSeats: 2 });
    const viewModel = aViewModel({
      state: { status: ScreenStatus.READY, data: toContent([trip]) },
    });
    await render(<TodayView {...viewModel} />);

    await fireEvent.press(screen.getByTestId('today.trip_trip-1.leave_button'));

    expect(viewModel.onLeave).toHaveBeenCalledWith('trip-1');
  });

  it('heads each group with its name and spins only the card whose action is under way', async () => {
    const otherTrip = aTripOverview({
      id: toTripId('trip-2')._unsafeUnwrap(),
      groupId: toGroupId('group-2')._unsafeUnwrap(),
      groupName: 'Les Couche-tard',
    });
    const data = toContent([aTripOverview(), otherTrip]);
    await render(
      <TodayView
        {...aViewModel({ pendingTripId: 'trip-2', state: { status: ScreenStatus.READY, data } })}
      />,
    );

    expect(screen.getByText('Les Lève-tôt')).toBeTruthy();
    expect(screen.getByText('Les Couche-tard')).toBeTruthy();
    expect(screen.getByTestId('today.trip_trip-2.join_button.spinner')).toBeTruthy();
    expect(screen.queryByTestId('today.trip_trip-1.join_button.spinner')).toBeNull();
  });

  it('explains why the last action failed', async () => {
    await render(
      <TodayView {...aViewModel({ actionError: 'Cette voiture vient de se remplir.' })} />,
    );

    expect(screen.getByTestId('today.action_error_banner')).toHaveTextContent(
      'Cette voiture vient de se remplir.',
    );
  });

  it('shows the error card with its retry when the trips cannot load', async () => {
    const retry = jest.fn();
    await render(
      <TodayView
        {...aViewModel({
          state: {
            status: ScreenStatus.ERROR,
            error: { code: DomainErrorCode.UNEXPECTED },
            cache: null,
            retry,
          },
        })}
      />,
    );

    await fireEvent.press(screen.getByTestId('today.retry_button'));

    expect(screen.getByTestId('today.error_banner')).toBeTruthy();
    expect(retry).toHaveBeenCalled();
  });

  it('loads the day again on a pull-to-refresh', async () => {
    const viewModel = aViewModel();
    await render(<TodayView {...viewModel} />);

    // The test renderer leaves the refresh control out of the tree: pull it from the scroll view.
    const refreshControl: unknown = screen.getByTestId('today.scroll').props.refreshControl;
    if (!isValidElement<RefreshControlProps>(refreshControl)) {
      throw new Error('The scroll view has no refresh control');
    }
    await act(async () => {
      refreshControl.props.onRefresh?.();
    });

    expect(viewModel.onRefresh).toHaveBeenCalled();
  });
});
