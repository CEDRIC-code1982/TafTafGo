import { useState } from 'react';
import { Linking } from 'react-native';

interface WebPage {
  /** The phone could not open the page the last time it was asked to. */
  hasFailed: boolean;
  /** Forgets that failure, for a screen that clears its messages. */
  onDismiss: () => void;
  onOpen: () => void;
}

/** Opens a public web page in the browser of the phone, and says when the phone could not. */
export const useWebPage = (url: string): WebPage => {
  const [hasFailed, setHasFailed] = useState(false);

  const handleOpen = () => {
    setHasFailed(false);
    Linking.openURL(url).catch(() => setHasFailed(true));
  };

  return { hasFailed, onDismiss: () => setHasFailed(false), onOpen: handleOpen };
};
