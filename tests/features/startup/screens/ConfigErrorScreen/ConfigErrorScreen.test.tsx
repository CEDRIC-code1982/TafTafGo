import { render, screen } from '@testing-library/react-native';

import { ConfigErrorScreen } from '@/features/startup/screens/ConfigErrorScreen';

describe('ConfigErrorScreen', () => {
  it('lists the configuration issues', async () => {
    await render(<ConfigErrorScreen issues={['supabaseUrl: Invalid URL']} />);

    expect(screen.getByTestId('config_error.screen')).toBeTruthy();
    expect(screen.getByTestId('config_error.issue_list')).toHaveTextContent(
      'supabaseUrl: Invalid URL',
    );
  });

  it('tells the user what to do, without the name of a project file', async () => {
    await render(<ConfigErrorScreen issues={['supabaseUrl: Invalid URL']} />);

    expect(
      screen.getByText(
        'Cette version est mal configurée. Installe la dernière version, puis réessaie.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/\.env/)).toBeNull();
  });
});
