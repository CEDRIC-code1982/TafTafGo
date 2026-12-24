import { z } from 'zod';

const countSchema = z.number().int().nonnegative();

/** Answer of preview_account_deletion: one row per group the account is still tied to. */
export const groupDeparturesSchema = z.array(
  z.object({
    group_id: z.string(),
    group_name: z.string(),
    upcoming_trip_count: countSchema,
    freed_seat_count: countSchema,
    past_trip_count: countSchema,
    open_balance_cents: z.number().int(),
    owed_cents: countSchema,
    due_cents: countSchema,
    successor_id: z.string().nullable(),
    successor_first_name: z.string().nullable(),
    is_group_erased: z.boolean(),
  }),
);
export type GroupDepartureDto = z.infer<typeof groupDeparturesSchema>[number];

/** delete_my_account answers nothing. */
export const deletedAccountSchema = z.unknown();
