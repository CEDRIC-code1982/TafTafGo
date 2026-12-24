import { z } from 'zod';

// get_my_profile returns one row, or none while the user has not given a first name.
export const getMyProfileResponseSchema = z
  .array(z.object({ first_name: z.string().min(1) }))
  .max(1);
export type ProfileDto = z.infer<typeof getMyProfileResponseSchema>[number];

// set_profile returns nothing: its answer carries no data to check.
export const setProfileResponseSchema = z.unknown();
