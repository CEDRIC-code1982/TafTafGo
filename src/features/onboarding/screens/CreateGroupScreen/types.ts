/** What useCreateGroupViewModel hands to CreateGroupView: the field, its error and the actions. */
export interface CreateGroupViewModel {
  name: string;
  /** Characters the field takes at most. */
  maxLength: number;
  /** Says how to fix the name, or why the group was not created; shown under the field. */
  error?: string;
  isCreating: boolean;
  onChangeName: (name: string) => void;
  onSubmit: () => void;
}
