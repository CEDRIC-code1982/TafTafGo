/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The folder of the company space demo, that GitHub Pages publishes. */
export const DEMO_FOLDER = join(__dirname, '..', '..', 'docs', 'entreprise');

export const readDemoFile = (name: string): string => readFileSync(join(DEMO_FOLDER, name), 'utf8');

export interface MonthFacts {
  month: string;
  registered: number;
  active: number;
  trips: number;
  groupCount: number;
}

export interface PublishedMonth {
  month: string;
  registered: number;
  active: number | null;
  trips: number | null;
}

/** What a server would know about one group over the year. */
export interface YearGroup {
  trips: number;
  participants: number;
  oneWayKm: number | null;
}

export interface YearReport {
  firstMonth: string;
  lastMonth: string;
  shownMonths: string[];
  hiddenMonths: string[];
  headcount: number | null;
  registered: number;
  averageActive: number | null;
  /** In percent, rounded down. */
  share: number | null;
  trips: number | null;
  kilometres: number | null;
  occupancy: number | null;
}

export interface DemoMember {
  id: string;
  name: string;
  joinedOn: string;
  admission: string;
}

export interface DemoRequest {
  id: string;
  name: string;
  requestedOn: string;
}

/** Colours of the graphic charter, as #rrggbb in lower case. */
export interface BrandColours {
  main: string;
  secondary: string | null;
}

export interface DemoState {
  version: number;
  month: string;
  accent: string;
  brand: BrandColours | null;
  headcount: number | null;
  codeNumber: number;
  acceptedIds: string[];
  refusedIds: string[];
  removedIds: string[];
}

export interface DemoData {
  companyName: string;
  today: string;
  invitationBaseUrl: string;
  domains: string[];
  accents: { id: string; name: string; lightPrimary: string }[];
  brandAccent: { id: string; name: string };
  closedMonths: MonthFacts[];
  yearGroups: YearGroup[];
  members: DemoMember[];
  requests: DemoRequest[];
}

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface ThemeShades {
  primary: string;
  primarySoft: string;
  onPrimarySoft: string;
}

export interface BrandShades {
  light: ThemeShades;
  dark: ThemeShades;
  paper: { accent: string; band: string };
}

export interface ColourAdjustment {
  role: 'main' | 'secondary';
  place: 'light' | 'lightSoftText' | 'dark' | 'darkSoftText' | 'paper';
  entered: string;
  applied: string;
}

export interface DemoColours {
  buildShades: (brand: BrandColours) => BrandShades;
  formatCode: (colour: string) => string;
  isColour: (value: unknown) => boolean;
  listAdjustments: (brand: BrandColours) => ColourAdjustment[];
  listVariables: (brand: BrandColours) => [string, string][];
  parseCode: (text: string) => string | null;
}

export interface DemoLogic {
  LOGO_TYPES: string[];
  UNREADABLE_LOGO_MESSAGE: string;
  acceptRequest: (state: DemoState, id: string) => DemoState;
  buildYearReport: (facts: {
    closedMonths: MonthFacts[];
    yearGroups: YearGroup[];
    headcount: number | null;
  }) => YearReport;
  createInitialState: () => DemoState;
  describeHeadcountProblem: (text: string) => string | null;
  describeLogoDimensionsProblem: (dimensions: ImageDimensions) => string | null;
  describeLogoFileProblem: (file: { type: string; size: number }) => string | null;
  filterMembers: (members: DemoMember[], query: string) => DemoMember[];
  fitLogo: (dimensions: ImageDimensions) => ImageDimensions;
  formatDate: (isoDate: string) => string;
  formatFigure: (value: number | null) => string;
  formatMonth: (isoMonth: string) => string;
  formatMonthNames: (isoMonths: string[]) => string;
  formatOccupancy: (occupancy: number | null) => string;
  formatShare: (report: Pick<YearReport, 'headcount' | 'share'>) => string;
  getBrand: (state: DemoState) => BrandColours;
  getCompanyCode: (state: DemoState) => string;
  getInvitationLink: (state: DemoState) => string;
  getYearReport: (state: DemoState) => YearReport;
  listMembers: (state: DemoState) => DemoMember[];
  listPublishedMonths: () => PublishedMonth[];
  listRequests: (state: DemoState) => DemoRequest[];
  parseHeadcount: (text: string) => number | null;
  parseStoredLogo: (text: unknown) => string | null;
  parseStoredState: (text: string | null) => DemoState;
  refuseRequest: (state: DemoState, id: string) => DemoState;
  removeMember: (state: DemoState, id: string) => DemoState;
  renewCode: (state: DemoState) => DemoState;
  selectAccent: (state: DemoState, accent: string) => DemoState;
  setBrandColour: (state: DemoState, role: string, colour: string | null) => DemoState;
  setHeadcount: (state: DemoState, headcount: number | null) => DemoState;
  toPublishedMonth: (facts: MonthFacts) => PublishedMonth;
}

export interface CompanyDemo {
  colours: DemoColours;
  data: DemoData;
  logic: DemoLogic;
}

/**
 * Runs the classic scripts of the page in the current realm, as a browser does, and returns the
 * namespace they share. The page has no module to import.
 */
export const runDemoScripts = (names: string[]): CompanyDemo => {
  for (const name of names) {
    new Function(readDemoFile(name))();
  }

  return (globalThis as unknown as { CompanyDemo: CompanyDemo }).CompanyDemo;
};
