import { DomainErrorCode } from '@taftafgo/domain/types';

/** Server functions of the phones the server writes to. */
export const NotificationRpc = {
  REGISTER_PHONE: 'register_phone',
  UNREGISTER_PHONE: 'unregister_phone',
} as const;
export type NotificationRpc = (typeof NotificationRpc)[keyof typeof NotificationRpc];

/** The platforms the server accepts, as it names them. */
export const PhonePlatform = {
  ANDROID: 'android',
  IOS: 'ios',
} as const;
export type PhonePlatform = (typeof PhonePlatform)[keyof typeof PhonePlatform];

/** Exceptions the phone functions raise, as domain codes. */
export const PHONE_SERVER_ERRORS: ReadonlyMap<string, DomainErrorCode> = new Map([
  ['NOT_AUTHENTICATED', DomainErrorCode.NOT_AUTHENTICATED],
  ['PUSH_TOKEN_INVALID', DomainErrorCode.INVALID_INPUT],
  ['PLATFORM_INVALID', DomainErrorCode.INVALID_INPUT],
]);
