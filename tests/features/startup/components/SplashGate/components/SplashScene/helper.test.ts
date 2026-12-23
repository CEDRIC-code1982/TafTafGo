import { toDiscGeometry } from '@/features/startup/components/SplashGate/components/SplashScene/helper';

describe('toDiscGeometry', () => {
  it('centres the disc on the given point', () => {
    const disc = toDiscGeometry(400, 800, 300, 400);

    expect(disc.left + disc.diameter / 2).toBe(300);
    expect(disc.top + disc.diameter / 2).toBe(400);
  });

  it.each([
    ['a phone', 390, 844, 289, 422],
    ['a tablet', 1024, 1366, 606, 683],
    ['a landscape window', 1366, 1024, 777, 512],
  ])('covers every corner of %s before the disc stops growing', (_, width, height, x, y) => {
    const radius = toDiscGeometry(width, height, x, y).diameter / 2;
    const cornerDistances = [
      Math.hypot(x, y),
      Math.hypot(width - x, y),
      Math.hypot(x, height - y),
      Math.hypot(width - x, height - y),
    ];

    expect(radius).toBeGreaterThan(Math.max(...cornerDistances) * 1.5);
  });
});
