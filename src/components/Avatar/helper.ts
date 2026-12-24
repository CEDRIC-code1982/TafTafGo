// Shown in place of the initial of a member who deleted their account.
const UNKNOWN_INITIAL = '?';

/** The letter an avatar shows for a first name, or « ? » when the name is gone. */
export const getInitial = (firstName: string | null): string => {
  // Split by character, not by code unit: a name can start with an emoji.
  const [initial] = Array.from(firstName ?? '');

  return initial?.toLocaleUpperCase('fr-FR') ?? UNKNOWN_INITIAL;
};
