import { z } from 'zod';

/** register_phone and unregister_phone answer nothing. */
export const phoneAnswerSchema = z.unknown();

/** What the server attaches to a notification, to say where a tap leads. */
export const tapDataSchema = z.discriminatedUnion('screen', [
  z.object({ screen: z.literal('DAY'), groupId: z.string(), date: z.string() }),
  z.object({ screen: z.literal('BALANCES'), groupId: z.string() }),
]);
export type TapDataDto = z.infer<typeof tapDataSchema>;

/** What the device memory holds, as this version of the app writes it. */
export const notificationRecordSchema = z.object({
  hasAsked: z.boolean(),
  // The fields with a default are missing from the records written by earlier versions of the app.
  // Refusing them would lose the addresses that the server still has to forget.
  hasAccepted: z.boolean().default(false),
  registeredAddress: z.string().nullable(),
  addressesToRemove: z.array(z.string()),
  isMaybeReceiving: z.boolean().default(false),
});
