import { useState } from 'react';
import { Linking } from 'react-native';

interface PhoneSettings {
  /** The phone could not open its settings the last time it was asked to. */
  hasFailed: boolean;
  onOpen: () => void;
}

/** Opens the page of the app in the settings of the phone, and says when the phone could not. */
export const usePhoneSettings = (): PhoneSettings => {
  const [hasFailed, setHasFailed] = useState(false);

  const handleOpen = () => {
    setHasFailed(false);
    Linking.openSettings().catch(() => setHasFailed(true));
  };

  return { hasFailed, onOpen: handleOpen };
};
