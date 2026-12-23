/** Diameter of an avatar: medium for passengers, large for the driver of a card. */
export const AvatarSize = {
  MEDIUM: 'medium',
  LARGE: 'large',
} as const;
export type AvatarSize = (typeof AvatarSize)[keyof typeof AvatarSize];

/** Colour of an avatar: primary for the driver of my car, inverse for another driver, accent for a passenger. */
export const AvatarTone = {
  PRIMARY: 'primary',
  INVERSE: 'inverse',
  ACCENT: 'accent',
} as const;
export type AvatarTone = (typeof AvatarTone)[keyof typeof AvatarTone];
