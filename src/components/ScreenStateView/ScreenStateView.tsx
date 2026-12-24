import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../core/theme';
import { formatTime, FR } from '../../locales';
import { ScreenStatus, type CachedData, type ScreenState } from '../../types/screenState';
import { DomainErrorCode } from '@taftafgo/domain/types';

interface ScreenStateViewProps<D> {
  /** Scope of the screen, for the testIDs of the error card and its retry button. */
  scope: string;
  /** Any domain error fits (a trip error too): only its code is read, to tell offline apart. */
  state: ScreenState<D, { code: string }>;
  renderReady: (data: D) => ReactNode;
  renderLoading?: () => ReactNode;
  renderEmpty?: () => ReactNode;
}

interface CachedContentProps<D> {
  scope: string;
  cache: CachedData<D>;
  isOffline: boolean;
  renderReady: (data: D) => ReactNode;
}

interface ErrorCardProps {
  scope: string;
  isOffline: boolean;
  onRetry: () => void;
}

/** Data loaded before the error: still readable, greyed out, under a banner with its time. */
const CachedContent = <D,>(props: CachedContentProps<D>) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const time = formatTime(props.cache.cachedAt);
  const label = props.isOffline
    ? FR.screenState.offlineBanner(time)
    : FR.screenState.cacheBanner(time);

  return (
    <View>
      <View style={styles.cacheBanner} testID={`${props.scope}.cache_banner`}>
        <Text style={styles.cacheBannerText}>{label}</Text>
      </View>
      <View style={styles.cachedContainer}>{props.renderReady(props.cache.data)}</View>
    </View>
  );
};

const ErrorCard = (props: ErrorCardProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const title = props.isOffline ? FR.screenState.offlineTitle : FR.screenState.errorTitle;
  const text = props.isOffline ? FR.screenState.offlineText : FR.screenState.errorText;

  return (
    <View style={styles.errorCard} testID={`${props.scope}.error_banner`}>
      <Text style={styles.errorTitle}>{title}</Text>
      <Text style={styles.errorText}>{text}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => props.onRetry()}
        style={styles.retryButton}
        testID={`${props.scope}.retry_button`}
      >
        <Text style={styles.retryLabel}>{FR.screenState.retry}</Text>
      </Pressable>
    </View>
  );
};

/**
 * Shows each state of a data screen the same way (design/screens/Etats.html): the screen renders
 * its loading, empty and ready content; an error shows the cached data, if any, above an error
 * card with a retry button.
 */
export const ScreenStateView = <D,>(props: ScreenStateViewProps<D>) => {
  const state = props.state;

  if (state.status === ScreenStatus.LOADING) {
    return props.renderLoading?.() ?? null;
  }
  if (state.status === ScreenStatus.EMPTY) {
    return props.renderEmpty?.() ?? null;
  }
  if (state.status === ScreenStatus.READY) {
    return props.renderReady(state.data);
  }

  const isOffline = state.error.code === DomainErrorCode.OFFLINE;

  return (
    <View>
      {state.cache !== null && (
        <CachedContent
          cache={state.cache}
          isOffline={isOffline}
          renderReady={props.renderReady}
          scope={props.scope}
        />
      )}
      <ErrorCard isOffline={isOffline} onRetry={state.retry} scope={props.scope} />
    </View>
  );
};
