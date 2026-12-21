import { renderHook, waitFor } from '@testing-library/react-native';
import { ok } from 'neverthrow';

import { aLocalDate, createFakeServices, createStateWrapper } from '../../utils/fakeServices';
import { useToday } from '@/state';

describe('useToday', () => {
  it('reads today in the given time zone from the clock port', async () => {
    const today = jest.fn(() => ok(aLocalDate('2026-12-18')));
    const wrapper = createStateWrapper(createFakeServices({ today }));

    const { result } = await renderHook(() => useToday('Europe/Paris'), { wrapper });

    await waitFor(() => expect(result.current.data).toBe('2026-12-18'));
    expect(today).toHaveBeenCalledWith('Europe/Paris');
  });
});
