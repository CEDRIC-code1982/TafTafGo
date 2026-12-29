import { AuthErrorCode } from '@taftafgo/domain/types';

/**
 * Codes of the auth server, as domain codes. Every way a link can fail to sign in reads as
 * an invalid link: expired, already used, or opened on a device that did not ask for it (the
 * proof kept by the asking device is missing). Anything else is unexpected.
 */
export const AUTH_SERVER_ERRORS: ReadonlyMap<string, AuthErrorCode> = new Map([
  ['bad_code_verifier', AuthErrorCode.INVALID_LINK],
  ['email_address_invalid', AuthErrorCode.INVALID_EMAIL],
  ['flow_state_expired', AuthErrorCode.INVALID_LINK],
  ['flow_state_not_found', AuthErrorCode.INVALID_LINK],
  ['invalid_credentials', AuthErrorCode.INVALID_PASSWORD],
  ['otp_expired', AuthErrorCode.INVALID_LINK],
  ['over_email_send_rate_limit', AuthErrorCode.TOO_MANY_REQUESTS],
  ['over_request_rate_limit', AuthErrorCode.TOO_MANY_REQUESTS],
  ['pkce_code_verifier_not_found', AuthErrorCode.INVALID_LINK],
]);

/**
 * Codes of the auth server that read differently for the code of the e-mail: the server says
 * otp_expired for a wrong code as well as for an expired or used one. Other codes read as in
 * AUTH_SERVER_ERRORS.
 */
export const EMAIL_CODE_SERVER_ERRORS: ReadonlyMap<string, AuthErrorCode> = new Map([
  ['otp_expired', AuthErrorCode.INVALID_CODE],
]);
