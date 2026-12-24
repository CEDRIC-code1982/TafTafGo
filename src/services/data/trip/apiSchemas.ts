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
    absentees: z.array(participantSchema),
    departs_at: z.iso.datetime({ offset: true }),
    // Kept as the server wrote it: it goes back as is with the next validation.
    validated_at: z.iso.datetime({ offset: true }).nullable(),
    // Booked by the validation, null before it. The passenger share stays null when the driver
    // rode alone.
    passenger_share_cents: z.int().nullable(),
    driver_share_cents: z.int().nullable(),
  }),
);
export type TripDto = z.infer<typeof listMyTripsResponseSchema>[number];
export type TripParticipantDto = z.infer<typeof participantSchema>;

// list_trip_candidates returns a row per person the driver may count aboard.
export const listTripCandidatesResponseSchema = z.array(
  z.object({
    member_id: z.uuid(),
    // Null once the member deleted their account.
    first_name: z.string().min(1).nullable(),
    is_available: z.boolean(),
  }),
);
export type TripCandidateDto = z.infer<typeof listTripCandidatesResponseSchema>[number];

// create_trip returns the id of the new trip, as a bare string.
export const createTripResponseSchema = z.uuid();

// join_trip, leave_trip, update_trip, cancel_trip and validate_trip return nothing: their answer
// carries no data to check.
export const voidResponseSchema = z.unknown();
