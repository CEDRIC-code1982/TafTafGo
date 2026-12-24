import { useState } from 'react';

import {
  mapScreenState,
  toScreenState,
  useSaveTypicalWeek,
  useTypicalWeek,
} from '../../../../../state';
import { toggleDayStatus, toSaveErrorMessage, toTypicalDayItems } from '../helper';
import type { TypicalWeekViewModel } from '../types';
import type { DayStatus, TypicalWeek } from '@taftafgo/domain/types';

interface TypicalWeekViewModelParams {
  /** Called once the server has saved the typical week. */
  onDone: () => void;
}

/** Logic of « Ma semaine type »: the five choices, changed on the device then saved at once. */
export const useTypicalWeekViewModel = (
  params: TypicalWeekViewModelParams,
): TypicalWeekViewModel => {
  const typicalWeek = useTypicalWeek();
  const saveTypicalWeek = useSaveTypicalWeek();
  // Null until a day is touched: what the server holds then shows, however late it comes.
  const [editedWeek, setEditedWeek] = useState<TypicalWeek | null>(null);
  const shownWeek = editedWeek ?? typicalWeek.data;

  const handleSelectStatus = (weekday: number, status: DayStatus) => {
    if (shownWeek !== undefined) {
      setEditedWeek(toggleDayStatus(shownWeek, weekday, status));
      saveTypicalWeek.reset();
    }
  };

  const handleSubmit = () => {
    if (shownWeek !== undefined) {
      saveTypicalWeek.mutate(shownWeek, { onSuccess: () => params.onDone() });
    }
  };

  return {
    state: mapScreenState(
      toScreenState(typicalWeek, () => false),
      (savedWeek) => toTypicalDayItems(editedWeek ?? savedWeek),
    ),
    submitError: saveTypicalWeek.error === null ? null : toSaveErrorMessage(saveTypicalWeek.error),
    isSubmitDisabled: shownWeek === undefined,
    isSubmitting: saveTypicalWeek.isPending,
    onSelectStatus: handleSelectStatus,
    onSubmit: handleSubmit,
  };
};
