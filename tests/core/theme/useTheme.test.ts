import { renderHook } from '@testing-library/react-native';
import { useColorScheme } from 'react-native';

import { DARK_THEME, LIGHT_THEME, useTheme } from '@/core/theme';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockedUseColorScheme = useColorScheme as jest.Mock;

describe('useTheme', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('gives the dark theme when the phone is in dark mode', async () => {
    mockedUseColorScheme.mockReturnValue('dark');

    const { result } = await renderHook(() => useTheme());

    expect(result.current).toBe(DARK_THEME);
    expect(result.current.color.surfaceApp).toBe('#0F0F24');
  });

  it.each(['light', 'unspecified', null])('gives the light theme for %p', async (scheme) => {
    mockedUseColorScheme.mockReturnValue(scheme);

    const { result } = await renderHook(() => useTheme());

    expect(result.current).toBe(LIGHT_THEME);
  });
});

describe('themes', () => {
  it('share the scales and differ by their colours', () => {
    expect(DARK_THEME.space).toBe(LIGHT_THEME.space);
    expect(DARK_THEME.typography).toBe(LIGHT_THEME.typography);
    expect(Object.keys(DARK_THEME.color)).toEqual(Object.keys(LIGHT_THEME.color));
    expect(DARK_THEME.color.primary).not.toBe(LIGHT_THEME.color.primary);
  });
});
