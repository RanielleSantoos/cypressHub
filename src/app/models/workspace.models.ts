export interface Screen {
  id: string;
  name: string;
  route: string | null;
  sourceDirectory: string | null;
}

export interface TestCase {
  id: string;
  name: string;
  screenId: string | null;
  specPath: string | null;
  specAvailable: boolean;
  caseCount?: number | null;
}

export type Recurrence = 'ONCE' | 'DAILY' | 'WEEKLY';
export const scheduleRecurrenceNames: Record<Recurrence, string> = {
  ONCE: 'Uma vez', DAILY: 'Diária', WEEKLY: 'Semanal',
};
export const scheduleRecurrences = Object.keys(scheduleRecurrenceNames) as Recurrence[];
export type ScheduleRunStatus = 'PENDING' | 'RUNNING' | 'PASSED' | 'FAILED' | 'CANCELLED';
export type ReportDeliveryStatus = 'PENDING' | 'SENDING' | 'SENT' | 'FAILED' | 'SKIPPED';

export interface RunSummary {
  passed: number;
  failed: number;
  notRun: number;
  failures?: { name: string; message: string }[];
  notRunTests?: string[];
}
export type ScheduleBrowser = 'CHROME' | 'EDGE' | 'FIREFOX' | 'ELECTRON';
export const scheduleBrowserNames: Record<ScheduleBrowser, string> = {
  CHROME: 'Google Chrome', EDGE: 'Microsoft Edge', FIREFOX: 'Mozilla Firefox', ELECTRON: 'Electron',
};
export const scheduleBrowsers = Object.keys(scheduleBrowserNames) as ScheduleBrowser[];
export type ReportDestination = 'EMAIL' | 'JIRA' | 'CONFLUENCE';

interface SchedulePreferences {
  browser: ScheduleBrowser;
  workers?: number;
  reportDestinations: ReportDestination[];
}

export interface RunCypress extends SchedulePreferences {
  screenIds: string[];
  reportJiraUrl?: string;
  reportQaJiraUrl?: string;
}

export interface CreateSchedule extends RunCypress {
  startAt: string;
  recurrence: Recurrence;
}

export interface Schedule extends Omit<SchedulePreferences, 'reportDestinations'> {
  reportDestinations?: ReportDestination[];
  id: string;
  startAt: string;
  recurrence: Recurrence;
  screenId: string | null;
  screenIds: string[];
  testId: string | null;
  reportJiraUrl?: string | null;
  reportQaJiraUrl?: string | null;
  runStatus?: ScheduleRunStatus | null;
  runEnvironment?: string | null;
  runStartedAt?: string | null;
  runProgress?: number;
  runFinishedAt?: string | null;
  runError?: string | null;
  runSummary?: RunSummary | null;
  reportEmailStatus?: ReportDeliveryStatus | null;
  reportEmailError?: string | null;
  reportPublishStatus?: ReportDeliveryStatus | null;
  reportPublishError?: string | null;
  reportJiraAttachmentStatus?: ReportDeliveryStatus | null;
  reportJiraCommentStatus?: ReportDeliveryStatus | null;
}

export interface Workspace {
  screens: Screen[];
  tests: TestCase[];
  schedules: Schedule[];
}
