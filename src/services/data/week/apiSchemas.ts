import { z } from 'zod';

import { DayStatus } from '@taftafgo/domain/types';

const dayStatusSchema = z.enum(DayStatus);

/** Only the days that have a choice; the weekday runs from 1 (Monday) to 5 (Friday). */
export const listTypicalDaysResponseSchema = z.array(
  z.object({ weekday: z.number().int().min(1).max(5), status: dayStatusSchema }),
);
export type TypicalDayDto = z.infer<typeof listTypicalDaysResponseSchema>[number];

export const listDayPlansResponseSchema = z.array(
  z.object({
    plan_date: z.string(),
    status: dayStatusSchema.nullable(),
    is_exception: z.boolean(),
  }),
);
export type DayPlanDto = z.infer<typeof listDayPlansResponseSchema>[number];

/** The server answers nothing useful to a write: null, or an empty body. */
export const voidResponseSchema = z.unknown();
