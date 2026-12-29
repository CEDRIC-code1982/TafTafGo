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

export interface DemoState {
  version: number;
  month: string;
  accent: string;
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
  accents: { id: string; name: string }[];
  closedMonths: MonthFacts[];
  members: DemoMember[];
  requests: DemoRequest[];
}

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface DemoLogic {
  LOGO_TYPES: string[];
  UNREADABLE_LOGO_MESSAGE: string;
  acceptRequest: (state: DemoState, id: string) => DemoState;
  createInitialState: () => DemoState;
  describeLogoDimensionsProblem: (dimensions: ImageDimensions) => string | null;
  describeLogoFileProblem: (file: { type: string; size: number }) => string | null;
  filterMembers: (members: DemoMember[], query: string) => DemoMember[];
  fitLogo: (dimensions: ImageDimensions) => ImageDimensions;
  formatDate: (isoDate: string) => string;
  formatFigure: (value: number | null) => string;
  formatMonth: (isoMonth: string) => string;
  getCompanyCode: (state: DemoState) => string;
  getInvitationLink: (state: DemoState) => string;
  listMembers: (state: DemoState) => DemoMember[];
  listPublishedMonths: () => PublishedMonth[];
  listRequests: (state: DemoState) => DemoRequest[];
  parseStoredLogo: (text: unknown) => string | null;
  parseStoredState: (text: string | null) => DemoState;
  refuseRequest: (state: DemoState, id: string) => DemoState;
  removeMember: (state: DemoState, id: string) => DemoState;
  renewCode: (state: DemoState) => DemoState;
  toPublishedMonth: (facts: MonthFacts) => PublishedMonth;
}

export interface CompanyDemo {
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
