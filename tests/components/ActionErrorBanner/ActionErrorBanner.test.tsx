import { render, screen } from '@testing-library/react-native';

import { ActionErrorBanner } from '@/components/ActionErrorBanner';

describe('ActionErrorBanner', () => {
  it('shows the message, read aloud when it appears', async () => {
    await render(<ActionErrorBanner message="Pas de réseau" testID="account.error_banner" />);

    const banner = screen.getByTestId('account.error_banner');
    expect(banner).toHaveTextContent('Pas de réseau');
    expect(banner.props.accessibilityLiveRegion).toBe('polite');
  });
});
