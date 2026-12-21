/** The four states every data screen shows (see design/screens/Etats.html). */
export const ScreenStatus = {
  LOADING: 'loading',
  EMPTY: 'empty',
  ERROR: 'error',
  READY: 'ready',
} as const;
export type ScreenStatus = (typeof ScreenStatus)[keyof typeof ScreenStatus];

/** Data loaded before an error: it stays readable, greyed out, with the time it was loaded. */
export interface CachedData<D> {
  data: D;
  cachedAt: Date;
}

/**
 * What a screen shows, as its ViewModel hands it to its View. `cache` is null when nothing was
 * ever loaded; `retry` loads again.
 */
export type ScreenState<D, E> =
  | { status: typeof ScreenStatus.LOADING }
  | { status: typeof ScreenStatus.EMPTY }
  | { status: typeof ScreenStatus.ERROR; error: E; cache: CachedData<D> | null; retry: () => void }
  | { status: typeof ScreenStatus.READY; data: D };
