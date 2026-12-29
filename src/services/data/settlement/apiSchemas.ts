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

/** Answer of list_closed_month_history. net_cents is negative when I owed money. */
export const pastMonthsSchema = z.array(
  z.object({
    month: z.string(),
    net_cents: z.number(),
    trip_count: z.number(),
    transfers: z.array(transferSchema),
  }),
);
export type PastMonthDto = z.infer<typeof pastMonthsSchema>[number];

const monthTripSchema = z.object({
  trip_id: z.string(),
  date: z.string(),
  is_driver: z.boolean(),
  driver_first_name: z.string().nullable(),
  passenger_first_names: z.array(z.string().nullable()),
  price_cents: z.number(),
  participant_count: z.number(),
  net_cents: z.number(),
  concerned_month: z.string().nullable(),
});
export type MonthTripDto = z.infer<typeof monthTripSchema>;

const monthTripsRowSchema = z.object({
  net_cents: z.number(),
  passenger_cents: z.number(),
  passenger_trip_count: z.number(),
  driver_cents: z.number(),
  driver_trip_count: z.number(),
  trips: z.array(monthTripSchema),
});
export type MonthTripsDto = z.infer<typeof monthTripsRowSchema>;

/** Answer of get_my_month_trips: always one row, even for a month without a trip. */
export const monthTripsSchema = z.tuple([monthTripsRowSchema]);

/** The server answers nothing useful to a write: null, or an empty body. */
export const voidResponseSchema = z.unknown();
