import {
  mapScreenState,
  toScreenState,
  useOpenMonths,
  usePastMonths,
  useToday,
} from '../../../../../state';
import { toPastMonthsContent } from '../helper';
import type { PastMonthsViewModel } from '../types';
import type { GroupId } from '@taftafgo/domain/types';

/** Prepares the closed months of a group for their screen. */
export const usePastMonthsViewModel = (groupId: GroupId): PastMonthsViewModel => {
  const pastMonths = usePastMonths(groupId);
  const openMonths = useOpenMonths();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = useToday(timeZone);
  const state = toScreenState(pastMonths, (data) => data.length === 0);

  // Every group always has its current month open: the open months name all of them.
  const currentMonths = (openMonths.data ?? []).filter((month) => month.isCurrent);
  const groupName = currentMonths.find((month) => month.groupId === groupId)?.groupName ?? null;

  return {
    groupName: currentMonths.length > 1 ? groupName : null,
    state: mapScreenState(state, (data) => toPastMonthsContent(data, today.data)),
  };
};
