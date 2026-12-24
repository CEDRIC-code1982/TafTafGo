import { fireEvent, render, screen } from '@testing-library/react-native';

import { ChipVariant } from '@/components/Chip';
import { TripAction, TripCard, type TripCardItem } from '@/features/today/components/TripCard';

const CARD = 'today.trip_trip-1';

const anItem = (overrides: Partial<TripCardItem> = {}): TripCardItem => ({
  id: 'trip-1',
  title: 'Léa conduit',
  times: 'Départ 08:05 · retour 17:45',
  driver: { id: 'lea', initial: 'L', name: 'Léa' },
  isMine: false,
  chip: null,
  passengers: [{ id: 'tom', initial: 'T', name: 'Tom' }],
  freeSeatCount: 2,
  seatsLabel: '2 places libres',
  cost: { text: '8,00\u00a0€ le trajet' },
  hint: null,
  action: TripAction.JOIN,
  actionLabel: 'Monter dans la voiture de Léa',
  ...overrides,
});

const renderCard = async (item: TripCardItem, isPending = false) => {
  const onJoin = jest.fn();
  const onLeave = jest.fn();
  const onEdit = jest.fn();
  const onValidate = jest.fn();
  await render(
    <TripCard
      isPending={isPending}
      item={item}
      onEdit={onEdit}
      onJoin={onJoin}
      onLeave={onLeave}
      onValidate={onValidate}
      scope="today"
    />,
  );

  return { onEdit, onJoin, onLeave, onValidate };
};

describe('TripCard', () => {
  it('shows who drives, who rides, the free seats and the price', async () => {
    await renderCard(anItem());

    expect(screen.getByTestId(`${CARD}.title`)).toHaveTextContent('Léa conduit');
    expect(screen.getByText('Départ 08:05 · retour 17:45')).toBeTruthy();
    expect(screen.getByLabelText('Léa')).toBeTruthy();
    expect(screen.getByTestId(`${CARD}.passenger_tom`)).toHaveTextContent('T');
    expect(screen.getByTestId(`${CARD}.seats_label`)).toHaveTextContent('2 places libres');
    expect(screen.getByTestId(`${CARD}.cost`)).toHaveTextContent('8,00\u00a0€ le trajet');
    expect(screen.queryByTestId(`${CARD}.chip`)).toBeNull();
  });

  it('gets the user in on « Monter », a button named after the driver', async () => {
    const { onJoin, onLeave } = await renderCard(anItem());

    await fireEvent.press(screen.getByTestId(`${CARD}.join_button`));

    expect(onJoin).toHaveBeenCalled();
    expect(onLeave).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Monter dans la voiture de Léa')).toBeTruthy();
  });

  it('gets the user out of their car on « Me retirer », and shows the split in full', async () => {
    const item = anItem({
      isMine: true,
      chip: { label: 'Ta voiture', variant: ChipVariant.PASSENGER },
      cost: { text: '8,00\u00a0€ ÷ 4 = ', emphasis: '2,00\u00a0€ chacun' },
      action: TripAction.LEAVE,
      actionLabel: 'Me retirer de la voiture de Léa',
    });
    const { onJoin, onLeave } = await renderCard(item);

    await fireEvent.press(screen.getByTestId(`${CARD}.leave_button`));

    expect(onLeave).toHaveBeenCalled();
    expect(onJoin).not.toHaveBeenCalled();
    expect(screen.getByTestId(`${CARD}.chip`)).toHaveTextContent('Ta voiture');
    expect(screen.getByTestId(`${CARD}.cost`)).toHaveTextContent(
      '8,00\u00a0€ ÷ 4 = 2,00\u00a0€ chacun',
    );
  });

  it('opens the trip the user drives on « Modifier »', async () => {
    const { onEdit, onJoin, onLeave } = await renderCard(
      anItem({ isMine: true, action: TripAction.EDIT, actionLabel: 'Modifier mon trajet' }),
    );

    await fireEvent.press(screen.getByTestId(`${CARD}.edit_button`));

    expect(onEdit).toHaveBeenCalled();
    expect(onJoin).not.toHaveBeenCalled();
    expect(onLeave).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Modifier mon trajet')).toBeTruthy();
  });

  it.each([
    { action: TripAction.VALIDATE, button: 'validate_button' },
    { action: TripAction.CORRECT, button: 'correct_button' },
  ])('opens the list of who rode on « $action »', async ({ action, button }) => {
    const { onEdit, onValidate } = await renderCard(
      anItem({ isMine: true, action, actionLabel: 'Mon trajet de vendredi' }),
    );

    await fireEvent.press(screen.getByTestId(`${CARD}.${button}`));

    expect(onValidate).toHaveBeenCalledTimes(1);
    expect(onEdit).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Mon trajet de vendredi')).toBeTruthy();
  });

  it('shows the hint only when there is one', async () => {
    await renderCard(anItem({ hint: 'Dis qui est vraiment monté.' }));

    expect(screen.getByTestId(`${CARD}.hint`)).toHaveTextContent('Dis qui est vraiment monté.');

    await screen.unmount();
    await renderCard(anItem());

    expect(screen.queryByTestId(`${CARD}.hint`)).toBeNull();
  });

  it('shows no button on a full car', async () => {
    await renderCard(anItem({ action: TripAction.NONE, freeSeatCount: 0, seatsLabel: 'Complet' }));

    expect(screen.queryByTestId(`${CARD}.join_button`)).toBeNull();
    expect(screen.queryByTestId(`${CARD}.leave_button`)).toBeNull();
    expect(screen.queryByTestId(`${CARD}.edit_button`)).toBeNull();
    expect(screen.getByTestId(`${CARD}.seats_label`)).toHaveTextContent('Complet');
  });

  it('marks a cancelled trip, without a seat count', async () => {
    await renderCard(
      anItem({
        action: TripAction.NONE,
        chip: { label: 'Annulé', variant: ChipVariant.CANCELLED },
        freeSeatCount: 0,
        seatsLabel: null,
      }),
    );

    expect(screen.getByTestId(`${CARD}.chip`)).toHaveTextContent('Annulé');
    expect(screen.queryByTestId(`${CARD}.seats_label`)).toBeNull();
  });

  it('spins and ignores presses while its action is under way', async () => {
    const { onJoin } = await renderCard(anItem(), true);

    await fireEvent.press(screen.getByTestId(`${CARD}.join_button`));

    expect(screen.getByTestId(`${CARD}.join_button.spinner`)).toBeTruthy();
    expect(onJoin).not.toHaveBeenCalled();
  });
});
