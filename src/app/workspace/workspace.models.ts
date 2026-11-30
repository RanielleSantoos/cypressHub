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
}

export type Recurrence = 'ONCE' | 'DAILY' | 'WEEKLY';
export type ScheduleBrowser = 'CHROME' | 'EDGE' | 'FIREFOX' | 'ELECTRON';
export type ReportDestination = 'EMAIL' | 'JIRA' | 'CONFLUENCE';

interface SchedulePreferences {
  browser: ScheduleBrowser;
  reportDestinations: ReportDestination[];
}

export interface CreateSchedule extends SchedulePreferences {
  startAt: string;
  recurrence: Recurrence;
  screenIds: string[];
}

export interface Schedule extends SchedulePreferences {
  id: string;
  startAt: string;
  recurrence: Recurrence;
  screenId: string | null;
  screenIds: string[];
  testId: string | null;
}

export interface Workspace {
  screens: Screen[];
  tests: TestCase[];
  schedules: Schedule[];
}
