import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ScreenStateView } from '@/components/ScreenStateView';
import { ScreenStatus, type ScreenState } from '@/types/screenState';
import { DomainErrorCode, type DomainError } from '@taftafgo/domain/types';

const SCOPE = 'sample';
const CACHED_AT = new Date(2026, 11, 18, 8, 2);

const renderState = async (state: ScreenState<string, DomainError>) => {
  await render(
    <ScreenStateView
      renderEmpty={() => <Text testID="sample.empty">empty</Text>}
      renderLoading={() => <Text testID="sample.loading">loading</Text>}
      renderReady={(data) => <Text testID="sample.ready">{data}</Text>}
      scope={SCOPE}
      state={state}
    />,
  );
};

describe('ScreenStateView', () => {
  it('renders the loading content while loading', async () => {
    await renderState({ status: ScreenStatus.LOADING });

    expect(screen.getByTestId('sample.loading')).toBeTruthy();
    expect(screen.queryByTestId('sample.ready')).toBeNull();
  });

  it('renders the empty content when there is no data', async () => {
    await renderState({ status: ScreenStatus.EMPTY });

    expect(screen.getByTestId('sample.empty')).toBeTruthy();
  });

  it('renders the data when ready', async () => {
    await renderState({ status: ScreenStatus.READY, data: 'Léa conduit' });

    expect(screen.getByTestId('sample.ready')).toHaveTextContent('Léa conduit');
    expect(screen.queryByTestId('sample.error_banner')).toBeNull();
  });

  it('renders nothing for a loading or empty state it has no content for', async () => {
    await render(
      <ScreenStateView
        renderReady={(data: string) => <Text>{data}</Text>}
        scope={SCOPE}
        state={{ status: ScreenStatus.LOADING }}
      />,
    );

    expect(screen.toJSON()).toBeNull();
  });

  it('shows an error card with a retry button when nothing was loaded', async () => {
    const retry = jest.fn();
    await renderState({
      status: ScreenStatus.ERROR,
      error: { code: DomainErrorCode.UNEXPECTED },
      cache: null,
      retry,
    });

    expect(screen.getByTestId('sample.error_banner')).toHaveTextContent(
      'Chargement impossible pour l’instant',
      { exact: false },
    );
    expect(screen.queryByTestId('sample.cache_banner')).toBeNull();
    await fireEvent.press(screen.getByTestId('sample.retry_button'));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('keeps the cached data readable under an offline banner with its time', async () => {
    await renderState({
      status: ScreenStatus.ERROR,
      error: { code: DomainErrorCode.OFFLINE },
      cache: { data: 'Léa conduit', cachedAt: CACHED_AT },
      retry: jest.fn(),
    });

    expect(screen.getByTestId('sample.cache_banner')).toHaveTextContent(
      'Hors connexion · données de 08:02',
    );
    expect(screen.getByTestId('sample.ready')).toHaveTextContent('Léa conduit');
    expect(screen.getByTestId('sample.error_banner')).toHaveTextContent('Hors connexion', {
      exact: false,
    });
  });

  it('dates the cached data without saying offline for another error', async () => {
    await renderState({
      status: ScreenStatus.ERROR,
      error: { code: DomainErrorCode.UNEXPECTED },
      cache: { data: 'Léa conduit', cachedAt: CACHED_AT },
      retry: jest.fn(),
    });

    expect(screen.getByTestId('sample.cache_banner')).toHaveTextContent('Données de 08:02');
  });
});
