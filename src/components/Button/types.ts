/** Weight of a button in its screen (design/components/Button.md). */
export const ButtonVariant = {
  PRIMARY: 'primary',
  TONAL: 'tonal',
  OUTLINE: 'outline',
  TEXT: 'text',
  DANGER: 'danger',
} as const;
export type ButtonVariant = (typeof ButtonVariant)[keyof typeof ButtonVariant];
