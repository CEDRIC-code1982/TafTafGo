/** What useFirstNameViewModel hands to FirstNameView: the field, its error and the actions. */
export interface FirstNameViewModel {
  firstName: string;
  /** Characters the field takes at most. */
  maxLength: number;
  /** Says how to fix the first name, or why it was not saved; shown under the field. */
  error?: string;
  isSaving: boolean;
  /** Set when the phone could not open the terms of use; shown under their link. */
  termsError?: string;
  onChangeFirstName: (firstName: string) => void;
  onSubmit: () => void;
  onOpenTerms: () => void;
}
