/** The group a valid code leads to, ready to display. */
export interface GroupPreviewContent {
  name: string;
  /** First letter of the first names the server shares, in the order they joined. */
  initials: string[];
  /** « Léa, Marc, Paul et 3 autres ». */
  membersLabel: string;
}

/** What useJoinGroupViewModel hands to JoinGroupView: the code, its outcome and the actions. */
export interface JoinGroupViewModel {
  /** The code as typed, with the dash shown after its first block. */
  code: string;
  /** Characters the field takes, dash included. */
  codeMaxLength: number;
  /** Why the code leads nowhere; shown under the field. */
  codeError?: string;
  isChecking: boolean;
  /** The group of a valid code, or null until one is found. */
  preview: GroupPreviewContent | null;
  isJoining: boolean;
  /** Why joining failed; shown in the card, under its button. */
  joinError?: string;
  isSigningOut: boolean;
  onChangeCode: (code: string) => void;
  onJoin: () => void;
  onSignOut: () => void;
}
