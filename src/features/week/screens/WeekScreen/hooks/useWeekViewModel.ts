import { useState } from 'react';

import { keepComingWeeks, toWeekOptions } from '../../../../../components/WeekPicker';
import { useCurrentTime } from '../../../../../hooks';
import { formatDayRange } from '../../../../../locales';
import { mapScreenState, useTypicalWeek } from '../../../../../state';
import { useWeekData } from '../../../hooks/useWeekData';
import { toDayRows, toTypicalWeekLabel } from '../helper';
import type { WeekViewModel } from '../types';
import type { WorkWeekId } from '@taftafgo/domain/types';

/**
 * Logic of « Ma semaine »: the five days of the picked week, each with the trip of the user or
 * what they planned. On a weekend it opens on the next week, this one being over.
 */
export const useWeekViewModel = (): WeekViewModel => {
  const [pickedWeekId, setPickedWeekId] = useState<WorkWeekId | undefined>(undefined);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const currentTime = useCurrentTime();
  const weekData = useWeekData();
  const typicalWeek = useTypicalWeek();

  const { today, weeks } = weekData;
  const comingWeeks = today === undefined ? [] : keepComingWeeks(weeks, today);
  const selectedWeek = weeks.find((week) => week.id === pickedWeekId) ?? comingWeeks[0];
  const dates = selectedWeek?.dates ?? [];
  const from = dates[0];
  const to = dates.at(-1);

  const handleRefresh = () => {
    setIsRefreshing(true);
    Promise.all([weekData.refetch(), typicalWeek.refetch()])
      .finally(() => setIsRefreshing(false))
      .catch(() => undefined);
  };

  return {
    rangeLabel: from === undefined || to === undefined ? null : formatDayRange(from, to),
    weeks: toWeekOptions(weeks, selectedWeek?.id),
    state: mapScreenState(weekData.state, (data) =>
      today === undefined ? [] : toDayRows(dates, data, today, currentTime),
    ),
    typicalWeekLabel: toTypicalWeekLabel(typicalWeek.data),
    isRefreshing,
    onRefresh: handleRefresh,
    onSelectWeek: setPickedWeekId,
  };
};
