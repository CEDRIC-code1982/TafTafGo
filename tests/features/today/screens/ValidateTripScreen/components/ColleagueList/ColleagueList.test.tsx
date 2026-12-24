import { fireEvent, render, screen } from '@testing-library/react-native';

import { ColleagueList } from '@/features/today/screens/ValidateTripScreen/components/ColleagueList';
import { FR } from '@/locales';

const ZOE = { id: 'zoe', name: 'Zoé', initial: 'Z', note: null, isDisabled: false };
const MARC = {
  id: 'marc',
  name: 'Marc',
  initial: 'M',
  note: FR.validateTrip.colleagueUnavailable,
  isDisabled: true,
};
const CONTENT = { items: [ZOE, MARC], notice: null };

describe('ColleagueList', () => {
  it('adds the colleague tapped', async () => {
    const onAdd = jest.fn();
    await render(<ColleagueList content={CONTENT} onAdd={onAdd} scope="validate_trip" />);

    await fireEvent.press(screen.getByTestId('validate_trip.colleague_zoe'));

    expect(onAdd).toHaveBeenCalledWith('zoe');
    expect(screen.queryByTestId('validate_trip.colleagues_note')).toBeNull();
  });

  it('tells why a colleague cannot be added', async () => {
    const onAdd = jest.fn();
    await render(<ColleagueList content={CONTENT} onAdd={onAdd} scope="validate_trip" />);

    const marc = screen.getByTestId('validate_trip.colleague_marc');
    await fireEvent.press(marc);

    expect(marc).toBeDisabled();
    expect(marc).toHaveProp('accessibilityLabel', `Marc, ${FR.validateTrip.colleagueUnavailable}`);
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('adds nobody while the list is being sent', async () => {
    await render(
      <ColleagueList content={CONTENT} isDisabled onAdd={jest.fn()} scope="validate_trip" />,
    );

    expect(screen.getByTestId('validate_trip.colleague_zoe')).toBeDisabled();
  });

  it('shows the notice that stands for the list', async () => {
    const content = { items: [], notice: FR.validateTrip.noColleague };
    await render(<ColleagueList content={content} onAdd={jest.fn()} scope="validate_trip" />);

    expect(screen.getByTestId('validate_trip.colleagues_note')).toHaveTextContent(
      FR.validateTrip.noColleague,
    );
  });
});
