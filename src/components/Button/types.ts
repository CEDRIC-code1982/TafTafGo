/** Weight of a button in its screen (design/components/Button.md). */
export const ButtonVariant = {
  PRIMARY: 'primary',
  ACCENT: 'accent',
  TONAL: 'tonal',
  OUTLINE: 'outline',
  TEXT: 'text',
  DANGER: 'danger',
} as const;
export type ButtonVariant = (typeof ButtonVariant)[keyof typeof ButtonVariant];
