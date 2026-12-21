import { render, screen } from '@testing-library/react-native';

import { HomeView } from '@/features/home/screens/HomeScreen/HomeView';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode } from '@taftafgo/domain/types';

describe('HomeView', () => {
  it('shows a skeleton in place of the day while loading, and the title at once', async () => {
    await render(<HomeView state={{ status: ScreenStatus.LOADING }} />);

    expect(screen.getByTestId('home.day_skeleton')).toBeTruthy();
    expect(screen.queryByTestId('home.day_label')).toBeNull();
    expect(screen.getByTestId('home.screen')).toHaveTextContent('TafTafGo', { exact: false });
  });

  it('shows the day once loaded', async () => {
    await render(
      <HomeView
        state={{ status: ScreenStatus.READY, data: { dayLabel: 'Vendredi 18 décembre' } }}
      />,
    );

    expect(screen.getByTestId('home.day_label')).toHaveTextContent('Vendredi 18 décembre');
  });

  it('shows an error card with a retry button when the day cannot be read', async () => {
    await render(
      <HomeView
        state={{
          status: ScreenStatus.ERROR,
          error: { code: DomainErrorCode.UNEXPECTED },
          cache: null,
          retry: jest.fn(),
        }}
      />,
    );

    expect(screen.getByTestId('home.error_banner')).toBeTruthy();
    expect(screen.getByTestId('home.retry_button')).toBeTruthy();
  });
});
