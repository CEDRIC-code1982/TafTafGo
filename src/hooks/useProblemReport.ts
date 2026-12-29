import { useWebPage } from './useWebPage';
import { SUPPORT_EMAIL } from '../core/webPages';
import { FR } from '../locales';

const SUBJECT = encodeURIComponent(FR.report.subject);
const BODY = encodeURIComponent(FR.report.body);
const REPORT_URL = `mailto:${SUPPORT_EMAIL}?subject=${SUBJECT}&body=${BODY}`;

interface ProblemReport {
  /** What to do when the phone has no mail app to open, null when there is nothing to say. */
  error: string | null;
  onDismiss: () => void;
  onReport: () => void;
}

/**
 * « Signaler un problème »: opens a message to complete in the mail app of the phone. Nothing
 * leaves the phone until the user sends it.
 */
export const useProblemReport = (): ProblemReport => {
  const message = useWebPage(REPORT_URL);

  return {
    error: message.hasFailed ? FR.report.openFailed(SUPPORT_EMAIL) : null,
    onDismiss: message.onDismiss,
    onReport: message.onOpen,
  };
};
