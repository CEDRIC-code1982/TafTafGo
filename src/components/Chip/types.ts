/** Who a chip speaks for (design/components/Chip.md). */
export const ChipVariant = {
  DRIVER: 'driver',
  PASSENGER: 'passenger',
} as const;
export type ChipVariant = (typeof ChipVariant)[keyof typeof ChipVariant];
