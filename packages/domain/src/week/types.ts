import type { ResultAsync } from 'neverthrow';

import type { DomainErrorCode, LocalDate, MemberId } from '../shared/types';

/** What someone intends to do on a working day: it creates no trip and books no seat. */
export const DayStatus = {
  REMOTE: 'REMOTE',
  PASSENGER: 'PASSENGER',
  DRIVER: 'DRIVER',
} as const;
export type DayStatus = (typeof DayStatus)[keyof typeof DayStatus];

/** Five choices, Monday first; null stands for a day left without a choice. */
export type TypicalWeek = (DayStatus | null)[];

/** The intention for one working day, once the typical week and its exceptions are applied. */
export interface DayPlan {
  date: LocalDate;
  /** Null when neither the typical week nor an exception says anything about the day. */
  status: DayStatus | null;
  /** True when the day was set on its own, apart from the typical week. */
  isException: boolean;
}

export const WorkWeekId = {
  CURRENT: 'current',
  NEXT: 'next',
} as const;
export type WorkWeekId = (typeof WorkWeekId)[keyof typeof WorkWeekId];

/** The five working days of a week, Monday first. */
export interface WorkWeek {
  id: WorkWeekId;
  dates: LocalDate[];
}

/** A colleague who goes to the office today as a passenger, but has no seat yet. */
export interface UnseatedColleague {
  memberId: MemberId;
  /** Null once the member deleted their account. */
  firstName: string | null;
}

/** Who is at the office today, among the colleagues of all my groups; I am never counted. */
export interface Presence {
  colleagueCount: number;
  unseatedColleagues: UnseatedColleague[];
}

export const WeekErrorCode = {
  /** The day is over: its plan can no longer change. */
  DAY_PAST: 'dayPast',
  /** I already drive that day: the trip wins over the plan. */
  ALREADY_DRIVING: 'alreadyDriving',
  /** I already have a seat that day: the trip wins over the plan. */
  ALREADY_RIDING: 'alreadyRiding',
} as const;
export type WeekErrorCode = (typeof WeekErrorCode)[keyof typeof WeekErrorCode];

export interface WeekError {
  code: WeekErrorCode | DomainErrorCode;
}

/** Port: my typical week and my day plans, implemented by the data layer. */
export interface WeekRepository {
  getTypicalWeek: () => ResultAsync<TypicalWeek, WeekError>;
  saveTypicalWeek: (typicalWeek: TypicalWeek) => ResultAsync<void, WeekError>;
  /** One plan per working day between the two dates, both included. */
  listDayPlans: (from: LocalDate, to: LocalDate) => ResultAsync<DayPlan[], WeekError>;
  setDayPlan: (date: LocalDate, status: DayStatus) => ResultAsync<void, WeekError>;
  getTodayPresence: () => ResultAsync<Presence, WeekError>;
}

export interface WeekServiceParams {
  weekRepository: WeekRepository;
}

export interface WeekService {
  getTypicalWeek: () => ResultAsync<TypicalWeek, WeekError>;
  /** Replaces the whole typical week: refused unless it holds five days. */
  saveTypicalWeek: (typicalWeek: TypicalWeek) => ResultAsync<void, WeekError>;
  /** Refused when the period is reversed or longer than 31 days. */
  listDayPlans: (from: LocalDate, to: LocalDate) => ResultAsync<DayPlan[], WeekError>;
  /** Sets one day apart from the typical week. */
  setDayPlan: (date: LocalDate, status: DayStatus) => ResultAsync<void, WeekError>;
  /** Tells who comes today, never who works from home nor anyone's typical week. */
  getTodayPresence: () => ResultAsync<Presence, WeekError>;
}
