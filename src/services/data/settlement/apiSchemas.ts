import { z } from 'zod';

/** Answer of list_my_open_months. net_cents is negative when I would owe money. */
export const openMonthsSchema = z.array(
  z.object({
    group_id: z.string(),
    group_name: z.string(),
    month: z.string(),
    is_current: z.boolean(),
    net_cents: z.number(),
    trip_count: z.number(),
    to_validate_count: z.number(),
  }),
);
export type OpenMonthDto = z.infer<typeof openMonthsSchema>[number];

const transferPartySchema = z.object({
  member_id: z.string(),
  first_name: z.string().nullable(),
  is_me: z.boolean(),
});
export type TransferPartyDto = z.infer<typeof transferPartySchema>;

const transferSchema = z.object({
  transfer_id: z.string(),
  debtor: transferPartySchema,
  creditor: transferPartySchema,
  amount_cents: z.number(),
  status: z.enum(['TO_PAY', 'DECLARED', 'CONFIRMED']),
});
export type TransferDto = z.infer<typeof transferSchema>;

/** Answer of list_my_closed_months. */
export const closedMonthsSchema = z.array(
  z.object({
    group_id: z.string(),
    group_name: z.string(),
    month: z.string(),
    transfers: z.array(transferSchema),
  }),
);
export type ClosedMonthDto = z.infer<typeof closedMonthsSchema>[number];

/** The server answers nothing useful to a write: null, or an empty body. */
export const voidResponseSchema = z.unknown();
