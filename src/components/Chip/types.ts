/** The role or the status a chip gives (design/components/Chip.md). */
export const ChipVariant = {
  DRIVER: 'driver',
  PASSENGER: 'passenger',
  CANCELLED: 'cancelled',
} as const;
export type ChipVariant = (typeof ChipVariant)[keyof typeof ChipVariant];
