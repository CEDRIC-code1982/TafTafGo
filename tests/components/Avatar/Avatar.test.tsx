import { render, screen } from '@testing-library/react-native';

import { Avatar, AvatarSize, AvatarTone } from '@/components/Avatar';

describe('Avatar', () => {
  it('shows the initial and gives assistive technologies the full name', async () => {
    await render(<Avatar initial="L" name="Léa" testID="today.avatar" />);

    expect(screen.getByTestId('today.avatar')).toHaveTextContent('L');
    expect(screen.getByLabelText('Léa')).toBeTruthy();
  });

  it.each(Object.values(AvatarSize))('renders the %p size', async (size) => {
    await render(<Avatar initial="L" name="Léa" size={size} testID="today.avatar" />);

    expect(screen.getByTestId('today.avatar')).toHaveTextContent('L');
  });

  it.each(Object.values(AvatarTone))('renders the %p tone', async (tone) => {
    await render(<Avatar initial="L" name="Léa" testID="today.avatar" tone={tone} />);

    expect(screen.getByTestId('today.avatar')).toHaveTextContent('L');
  });
});
