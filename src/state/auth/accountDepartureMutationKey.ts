/**
 * Shared by the mutations that make an account leave this phone, the sign-out and the deletion.
 * While one runs, the phone must not be registered again for the account that is leaving.
 */
export const ACCOUNT_DEPARTURE_MUTATION_KEY = ['accountDeparture'] as const;
