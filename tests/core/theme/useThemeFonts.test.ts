import { renderHook } from '@testing-library/react-native';
import { useFonts } from 'expo-font';

import { useThemeFonts } from '@/core/theme';

jest.mock('expo-font', () => ({ useFonts: jest.fn() }));

const mockedUseFonts = useFonts as jest.Mock;

describe('useThemeFonts', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('loads every face the type styles use', async () => {
    mockedUseFonts.mockReturnValue([false, null]);

    await renderHook(() => useThemeFonts());

    expect(Object.keys(mockedUseFonts.mock.calls[0][0])).toEqual([
      'BricolageGrotesque_700Bold',
      'BricolageGrotesque_800ExtraBold',
      'Inter_400Regular',
      'Inter_600SemiBold',
    ]);
  });

  it('is not ready while the fonts load', async () => {
    mockedUseFonts.mockReturnValue([false, null]);

    const { result } = await renderHook(() => useThemeFonts());

    expect(result.current).toBe(false);
  });

  it('is ready once the fonts are loaded', async () => {
    mockedUseFonts.mockReturnValue([true, null]);

    const { result } = await renderHook(() => useThemeFonts());

    expect(result.current).toBe(true);
  });

  it('is ready when loading failed, so that the app falls back to the system font', async () => {
    mockedUseFonts.mockReturnValue([false, new Error('font missing')]);

    const { result } = await renderHook(() => useThemeFonts());

    expect(result.current).toBe(true);
  });
});
