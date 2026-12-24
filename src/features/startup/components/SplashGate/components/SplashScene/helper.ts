// The disc reaches the farthest corner well before it stops growing, as in the design (radius of
// 750 for a corner 413 away): the screen is covered while the disc is still fast.
const DISC_OVERSIZE = 1.8;

export interface DiscGeometry {
  left: number;
  top: number;
  diameter: number;
}

/** Place and full size of the disc that covers a whole screen from a point of it. */
export const toDiscGeometry = (
  screenWidth: number,
  screenHeight: number,
  centerX: number,
  centerY: number,
): DiscGeometry => {
  const farthestX = Math.max(centerX, screenWidth - centerX);
  const farthestY = Math.max(centerY, screenHeight - centerY);
  const radius = Math.ceil(Math.hypot(farthestX, farthestY) * DISC_OVERSIZE);

  return { left: centerX - radius, top: centerY - radius, diameter: radius * 2 };
};
