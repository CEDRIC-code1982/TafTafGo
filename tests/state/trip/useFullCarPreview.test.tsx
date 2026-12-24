import { renderHook } from '@testing-library/react-native';
import { err, ok } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { useFullCarPreview } from '@/state';
import { toMoney, TripErrorCode } from '@taftafgo/domain/types';

const PRICE = toMoney(800)._unsafeUnwrap();
const PREVIEW = {
  participantCount: 3,
  passengerShareCents: toMoney(267)._unsafeUnwrap(),
  driverShareCents: toMoney(266)._unsafeUnwrap(),
  isEven: false,
};

describe('useFullCarPreview', () => {
  it('previews the split of the price once the seats are all taken', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    tripService.previewFullCar.mockReturnValue(ok(PREVIEW));

    const { result } = await renderHook(() => useFullCarPreview(PRICE, 2), { wrapper });

    expect(result.current).toEqual(PREVIEW);
    expect(tripService.previewFullCar).toHaveBeenCalledWith(PRICE, 2);
  });

  it('previews nothing while the price is missing', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => useFullCarPreview(undefined, 2), { wrapper });

    expect(result.current).toBeUndefined();
    expect(tripService.previewFullCar).not.toHaveBeenCalled();
  });

  it('previews nothing when the price cannot be shared', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    tripService.previewFullCar.mockReturnValue(err({ code: TripErrorCode.PRICE_OUT_OF_RANGE }));

    const { result } = await renderHook(() => useFullCarPreview(PRICE, 2), { wrapper });

    expect(result.current).toBeUndefined();
  });
});
