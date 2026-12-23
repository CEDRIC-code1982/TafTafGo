/** The group just created, ready to display. */
export interface GroupCreatedContent {
  /** « Partage ce code pour que tes collègues rejoignent « Covoit’ du bureau ». » */
  text: string;
  /** The code as read out, « K7QM-4XRP ». */
  code: string;
  /** « Valable jusqu’au 30 décembre. » */
  expiryLabel: string;
}

/** What useGroupCreatedViewModel hands to GroupCreatedView: the code to share and the actions. */
export interface GroupCreatedViewModel {
  /** The group just created, or null once it is dismissed. */
  content: GroupCreatedContent | null;
  onShare: () => void;
  onContinue: () => void;
}
