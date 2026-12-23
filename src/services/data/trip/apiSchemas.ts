import { z } from 'zod';

const participantSchema = z.object({
  member_id: z.uuid(),
  // Null once the member deleted their account.
  first_name: z.string().min(1).nullable(),
  is_me: z.boolean(),
});

// list_my_trips returns a row per trip, none when the period has no trip.
export const listMyTripsResponseSchema = z.array(
  z.object({
    trip_id: z.uuid(),
    group_id: z.uuid(),
    group_name: z.string().min(1),
    trip_date: z.string(),
    departure_time: z.string().regex(/^\d{2}:\d{2}$/),
    return_time: z.string().regex(/^\d{2}:\d{2}$/),
    price_cents: z.int(),
    seats: z.int().positive(),
    driver_member_id: z.uuid(),
    driver_first_name: z.string().min(1).nullable(),
    is_driver_me: z.boolean(),
    passengers: z.array(participantSchema),
    is_cancelled: z.boolean(),
  }),
);
export type TripDto = z.infer<typeof listMyTripsResponseSchema>[number];
export type TripParticipantDto = z.infer<typeof participantSchema>;

// create_trip returns the id of the new trip, as a bare string.
export const createTripResponseSchema = z.uuid();

// join_trip, leave_trip, update_trip and cancel_trip return nothing: their answer carries no
// data to check.
export const voidResponseSchema = z.unknown();
