import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, inject, Injectable, signal, TemplateRef, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { DateAdapter, MAT_DATE_LOCALE, NativeDateAdapter, provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, interval, Observable, Subscription } from 'rxjs';
import { errorMessage, ExecutionFilters, HubApi } from '../../services/hub-api';
import { ExecutionDefaults } from '../../services/execution-defaults';
import { HubToast } from '../../services/hub-toast';
import { TestCasesComponent } from '../test-cases/test-cases.component';
import { ExecutionListComponent } from '../../components/execution-list/execution-list.component';
import { groupScreenMenus, groupScreens } from '../../shared/utils/screen-groups';
import { ReportDestination, RunCypress, Schedule, scheduleBrowserNames, scheduleBrowsers, scheduleRecurrenceNames, scheduleRecurrences, ScheduleRunStatus, TestCase, Workspace } from '../../models/workspace.models';

type Section = 'agenda' | 'execucoes' | 'specs';

function searchable(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

@Injectable()
class ExecutionDateAdapter extends NativeDateAdapter {
  override parse(value: unknown): Date | null {
    if (typeof value !== 'string' || !value.trim()) return super.parse(value);
    const parts = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
    if (!parts) return this.invalid();
    const [, day, month, year] = parts.map(Number);
    const date = new Date(0);
    date.setFullYear(year, month - 1, day);
    date.setHours(0, 0, 0, 0);
    return year > 0 && date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
      ? date : this.invalid();
  }
}

function recentExecutionDates(): { start: Date; end: Date } {
  const end = new Date();
  end.setHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setDate(start.getDate() - 29);
  return { start, end };
}

function executionFilters(start: Date, end: Date, moduleId?: string): ExecutionFilters {
  const until = new Date(end);
  until.setDate(until.getDate() + 1);
  return { from: start.toISOString(), until: until.toISOString(), ...(moduleId && { moduleId }) };
}

const descriptions: Record<Section, string> = {
  agenda: 'Planeje as próximas execuções de testes.',
  execucoes: 'Dispare testes sob demanda e acompanhe os resultados.',
  specs: 'Explore os arquivos Cypress por módulo e consulte os casos de teste.',
};

@Component({
  imports: [TestCasesComponent, DatePipe, ExecutionListComponent, FormsModule, MatButtonModule, MatDatepickerModule,
    MatDialogModule, MatFormFieldModule, NgTemplateOutlet, RouterLink],
  providers: [provideNativeDateAdapter(), { provide: MAT_DATE_LOCALE, useValue: 'pt-BR' },
    { provide: DateAdapter, useClass: ExecutionDateAdapter }],
  templateUrl: './workspace.component.html',
})
export class WorkspaceComponent {
  private readonly api = inject(HubApi);
  private readonly executionDefaults = inject(ExecutionDefaults).read();
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(HubToast);
  private readonly removeScheduleDialog = viewChild.required<TemplateRef<{ $implicit: Schedule }>>('removeScheduleDialog');
  private workspaceRequest?: Subscription;

  readonly section = this.route.snapshot.data['section'] as Section;
  readonly immediateRun = this.section === 'execucoes';
  readonly title = this.route.snapshot.data['title'] as string;
  readonly description = descriptions[this.section];
  readonly projectId = signal('');
  readonly projectLoading = signal(true);
  readonly projectError = signal('');
  readonly workspace = signal<Workspace | null>(null);
  readonly loading = signal(false);
  readonly loadError = signal('');
  readonly saving = signal(false);
  private executionRefreshFailed = false;
  readonly screenModuleFilter = signal<string | null>(null);
  readonly specSearch = signal('');
  readonly availability = signal<'all' | 'available' | 'missing'>('all');
  readonly screenView = signal<'grade' | 'lista'>('grade');
  readonly scheduleEditorOpen = signal(false);
  readonly schedulePeriod = signal<'upcoming' | 'previous'>('upcoming');
  readonly scheduleModuleId = signal<string | null>(null);
  readonly scheduleMenu = signal<string | null>(null);
  readonly scheduleScreenIds = signal<string[]>([]);
  readonly selectedSpecCount = computed(() => {
    const screenIds = new Set(this.scheduleScreenIds());
    const specs = (this.workspace()?.tests ?? []).filter(({ screenId, specAvailable, specPath }) =>
      screenId && screenIds.has(screenId) && specAvailable && specPath);
    return new Set(specs.map(({ specPath }) => specPath)).size;
  });

  private readonly defaultExecutionDates = recentExecutionDates();
  readonly executionFilter = signal<ScheduleRunStatus | null>(null);
  readonly executionModuleFilter = signal('');
  readonly executionStartDate = signal<Date | null>(this.defaultExecutionDates.start);
  readonly executionEndDate = signal<Date | null>(this.defaultExecutionDates.end);
  private appliedExecutionFilters = executionFilters(this.defaultExecutionDates.start, this.defaultExecutionDates.end);
  readonly invalidExecutionRange = computed(() => {
    const start = this.executionStartDate();
    const end = this.executionEndDate();
    return !start || !end || !(start <= end);
  });
  readonly executionStatuses: { status: ScheduleRunStatus; label: string }[] = [
    { status: 'PENDING', label: 'Na fila' },
    { status: 'RUNNING', label: 'Executando' },
    { status: 'PASSED', label: 'Aprovadas' },
    { status: 'FAILED', label: 'Reprovadas' },
    { status: 'CANCELLED', label: 'Canceladas' },
  ];

  readonly visibleSchedules = computed(() => {
    const now = Date.now();
    const showPrevious = this.schedulePeriod() === 'previous';
    const schedules = (this.workspace()?.schedules ?? []).filter(({ runStatus, recurrence, startAt }) => {
      if (runStatus === 'RUNNING') return false;
      const isPrevious = runStatus === 'PASSED' || runStatus === 'FAILED' || runStatus === 'CANCELLED'
        || (!runStatus && recurrence === 'ONCE' && Date.parse(startAt) <= now);
      return showPrevious === isPrevious;
    });
    return showPrevious ? schedules.reverse() : schedules;
  });

  readonly executionTotals = computed(() => {
    const totals = { PENDING: 0, RUNNING: 0, PASSED: 0, FAILED: 0, CANCELLED: 0 };
    for (const schedule of this.workspace()?.schedules ?? []) {
      if (schedule.runStatus) totals[schedule.runStatus]++;
    }
    return totals;
  });

  readonly screenNames = computed(() => new Map(this.workspace()?.screens.map((screen) => [screen.id, screen.name])));
  readonly screenModules = computed(() => groupScreens(this.workspace()?.screens ?? []));
  readonly specModules = computed(() => {
    const screens = [...(this.workspace()?.screens ?? [])];
    const files = new Map<string, TestCase[]>();
    for (const test of this.workspace()?.tests ?? []) {
      if (!test.specPath) continue;
      const id = test.screenId ?? 'spec:' + test.id;
      if (!test.screenId) {
        const directory = test.specPath.slice(0, test.specPath.lastIndexOf('/'));
        screens.push({ id, name: test.name, sourceDirectory: directory, route: null });
      }
      const group = files.get(id) ?? [];
      group.push(test);
      files.set(id, group);
    }
    return groupScreens(screens).map(module => ({
      ...module,
      screens: module.screens.map(screen => ({
        ...screen,
        path: screen.sourceDirectory || screen.route || '',
        search: searchable([module.name, screen.name, screen.sourceDirectory, screen.route].join(' ')),
        files: (files.get(screen.id) ?? []).map(test => ({
          ...test, filename: test.specPath!.split('/').pop(), search: searchable(test.name + ' ' + test.specPath),
        })),
      })),
    }));
  });

  readonly visibleScreenModules = computed(() => {
    const moduleId = this.screenModuleFilter();
    const query = searchable(this.specSearch().trim());
    const status = this.availability();
    return this.specModules().filter(module => !moduleId || module.id === moduleId).map(module => {
      const screens = module.screens.flatMap(screen => {
        const matches = screen.search.includes(query);
        const files = screen.files.filter(file =>
          (matches || file.search.includes(query)) && (status === 'all' || file.specAvailable === (status === 'available')));
        if (!files.length && (screen.files.length || !matches || status !== 'all')) return [];
        const count = files.filter(file => file.specAvailable).reduce<number | null>((total, file) =>
          total === null || file.caseCount == null ? null : total + file.caseCount, 0);
        return [{ ...screen, files, count }];
      });
      return { ...module, screens, total: screens.reduce((sum, screen) => sum + screen.files.length, 0) };
    }).filter(module => module.screens.length);
  });
  readonly visibleSpecCount = computed(() => this.visibleScreenModules().reduce((sum, module) => sum + module.total, 0));
  readonly hasSpecFilters = computed(() => !!this.screenModuleFilter() || !!this.specSearch() || this.availability() !== 'all');
  readonly scheduleModule = computed(() => this.screenModules().find(({ id }) => id === this.scheduleModuleId()));
  readonly scheduleMenus = computed(() => groupScreenMenus(this.scheduleModule()?.screens ?? []));
  readonly visibleScheduleMenus = computed(() => {
    const filter = this.scheduleMenu();
    return this.scheduleMenus().filter((menu) => !filter || menu.name === filter);
  });

  readonly caseSelection = signal<{ spec: string | null; tela: string | null } | null>(null);

  applyExecutionFilters(): void {
    const start = this.executionStartDate();
    const end = this.executionEndDate();
    if (!start || !end || this.invalidExecutionRange()) return;
    this.appliedExecutionFilters = executionFilters(start, end, this.executionModuleFilter());
    this.refresh();
  }

  resetExecutionFilters(): void {
    const { start, end } = recentExecutionDates();
    this.executionStartDate.set(start);
    this.executionEndDate.set(end);
    this.executionModuleFilter.set('');
    this.executionFilter.set(null);
    this.applyExecutionFilters();
  }

  clearSpecFilters(): void {
    this.screenModuleFilter.set(null);
    this.specSearch.set('');
    this.availability.set('all');
  }

  readonly recurrenceNames = scheduleRecurrenceNames;
  readonly recurrences = scheduleRecurrences;
  readonly browserNames = scheduleBrowserNames;
  readonly browsers = scheduleBrowsers;
  readonly destinationNames: Record<ReportDestination, string> = {
    EMAIL: 'E-mail', JIRA: 'Publicar no Jira', CONFLUENCE: 'Confluence',
  };
  readonly destinations: ReportDestination[] = ['EMAIL', 'JIRA', 'CONFLUENCE'];
  readonly selectedDestinations = signal<ReportDestination[]>([]);

  scheduleDate = '';
  devJiraIssue = '';
  qaJiraIssue = '';
  scheduleRecurrence = this.executionDefaults.recurrence;
  scheduleBrowser = this.executionDefaults.browser;
  parallelExecution = false;
  executionWorkers = 2;
  readonly workerOptions = [2, 3, 4];

  constructor() {
    if (this.section === 'specs') {
      this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
        const spec = params.get('spec');
        const tela = params.get('tela');
        this.caseSelection.set(spec || tela ? { spec, tela } : null);
      });
    }
    this.loadProject();
    if (this.section === 'agenda' || this.section === 'execucoes') {
      interval(5_000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.refresh(true));
    }
  }

  loadProject(): void {
    this.projectLoading.set(true);
    this.projectError.set('');
    this.api.cypressCatalog().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.projectLoading.set(false)),
    ).subscribe({
      next: ({ project }) => {
        this.projectId.set(project.id);
        this.refresh();
      },
      error: (error: unknown) => this.projectError.set(errorMessage(error, 'Falha ao carregar o catálogo.')),
    });
  }

  refresh(background = false): void {
    const projectId = this.projectId();
    if (!projectId) return;
    if (background) {
      if (!this.workspace() || this.saving() || (this.workspaceRequest && !this.workspaceRequest.closed)) return;
    } else {
      this.workspaceRequest?.unsubscribe();
      this.loading.set(true);
      this.loadError.set('');
    }

    const request = this.immediateRun ? this.api.executions(projectId, this.appliedExecutionFilters) : this.api.workspace(projectId);
    this.workspaceRequest = request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        if (!background) this.loading.set(false);
      }),
    ).subscribe({
      next: (workspace) => {
        this.workspace.set(workspace);
        this.executionRefreshFailed = false;
        this.loadError.set('');
      },
      error: (error: unknown) => {
        if (background) {
          if (!this.executionRefreshFailed) {
            this.toast.show('warning', 'Falha ao atualizar as execuções. Os últimos resultados continuam visíveis.');
          }
          this.executionRefreshFailed = true;
        }
        else this.loadError.set(errorMessage(error, 'Falha ao carregar os dados do evologCypress.'));
      },
    });
  }

  createSchedule(): void {
    if (this.immediateRun) return;
    const target = this.executionTarget();
    if (!target) return;
    const date = new Date(this.scheduleDate);
    if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
      this.toast.show('warning', 'Informe uma data e hora futuras.');
      return;
    }
    const schedule = { ...target, startAt: date.toISOString(), recurrence: this.scheduleRecurrence };
    this.mutate(this.api.createSchedule(this.projectId(), schedule), (saved) => {
      this.scheduleDate = '';
      this.resetExecutionTarget();

      if (saved.runStatus) {
        this.toast.show('success', 'Agendamento registrado para execução.');
      } else if (schedule.recurrence === 'ONCE') {
        this.toast.show(
          'info',
          'Agendamento salvo como planejamento. Configure o executor Cypress no backend para colocar novos agendamentos na fila.',
        );
      } else {
        this.toast.show('success', 'Agendamento registrado como planejamento.');
      }
    });
  }

  runNow(): void {
    if (!this.immediateRun) return;
    const target = this.executionTarget();
    if (!target) return;
    this.mutate(this.api.runCypress(target), () => {
      this.resetExecutionTarget();
      this.scheduleEditorOpen.set(false);
      this.executionFilter.set(null);
      this.toast.show('success', 'Execução adicionada à fila. Acompanhe o status na lista.');
    }, 'Falha ao solicitar a execução. Atualize a lista antes de tentar novamente.');
  }

  private executionTarget(): RunCypress | null {
    const screenIds = this.scheduleScreenIds();
    if (this.saving() || !this.projectId() || !this.scheduleModule() || !screenIds.length) return null;
    const devJiraUrl = this.jiraUrl(this.devJiraIssue);
    const qaJiraUrl = this.jiraUrl(this.qaJiraIssue);
    if ((this.needsDevJiraLink() || this.devJiraIssue.trim()) && !devJiraUrl) {
      this.toast.show('warning', 'Informe uma chave ou um link válido para o Jira do Dev.');
      return null;
    }
    if (this.qaJiraIssue.trim() && !qaJiraUrl) {
      this.toast.show('warning', 'Informe uma chave ou um link válido para o Jira do QA.');
      return null;
    }
    return {
      screenIds,
      browser: this.scheduleBrowser, reportDestinations: this.selectedDestinations(),
      ...(this.parallelExecution && { workers: this.executionWorkers }),
      ...(devJiraUrl && { reportJiraUrl: devJiraUrl }),
      ...(qaJiraUrl && { reportQaJiraUrl: qaJiraUrl }),
    };
  }

  private resetExecutionTarget(): void {
    this.devJiraIssue = '';
    this.qaJiraIssue = '';
    this.parallelExecution = false;
    this.executionWorkers = 2;
    this.scheduleScreenIds.set([]);
    this.selectedDestinations.set([]);
  }

  jiraUrl(input: string): string | null {
    const value = input.trim();
    const key = value.match(/^[A-Z][A-Z0-9_]*-\d+$/i)?.[0]
      ?? value.match(/^https:\/\/evolog\.atlassian\.net\/(?:browse|issues)\/([A-Z][A-Z0-9_]*-\d+)\/?(?:[?#]\S*)?$/i)?.[1];
    if (!key) return null;
    const url = 'https://evolog.atlassian.net/browse/' + key.toUpperCase();
    return url.length <= 250 ? url : null;
  }

  needsDevJiraLink(): boolean {
    return (this.immediateRun || this.scheduleRecurrence === 'ONCE')
      && this.selectedDestinations().some((destination) => destination !== 'EMAIL');
  }

  toggleDestination(destination: ReportDestination, selected: boolean): void {
    this.selectedDestinations.update((current) => this.destinations.filter((option) =>
      option === destination ? selected : current.includes(option)));
  }

  scheduleDestinations(schedule: Schedule): string {
    return (schedule.reportDestinations ?? []).map((destination) => this.destinationNames[destination]).join(', ')
      || 'Sem envio';
  }

  scheduleStatusLabel(schedule: Schedule): string {
    if (schedule.runStatus === 'PENDING') return 'Na fila';
    if (schedule.runStatus === 'PASSED') return 'Aprovada';
    if (schedule.runStatus === 'CANCELLED') return 'Cancelada';
    if (schedule.runStatus === 'FAILED') return 'Reprovada';
    if (schedule.recurrence === 'ONCE' && Date.parse(schedule.startAt) <= Date.now()) return 'Horário passou sem execução';
    return 'Planejado';
  }

  selectScheduleModule(id: string | null): void {
    this.scheduleModuleId.set(id);
    this.scheduleMenu.set(null);
    this.scheduleScreenIds.set([]);
  }

  toggleScheduleScreen(screenId: string, selected: boolean): void {
    this.scheduleScreenIds.update((ids) => {
      if (!selected) return ids.filter((id) => id !== screenId);
      return ids.includes(screenId) ? ids : [...ids, screenId];
    });
  }

  scheduleLabel(schedule: Schedule): string {
    const screenIds = schedule.screenIds ?? [];
    if (screenIds.length) {
      const module = this.screenModules().find((group) => group.screens.some(({ id }) => id === screenIds[0]));
      const name = module?.name ?? 'Telas';
      return name + ' · ' + (screenIds.length === 1 ? '1 tela' : `${screenIds.length} telas`);
    }
    if (schedule.screenId) return this.screenNames().get(schedule.screenId) ?? 'Tela';
    if (schedule.testId) return this.workspace()?.tests.find((test) => test.id === schedule.testId)?.name ?? 'Teste';
    return 'Todos os testes';
  }

  scheduleScreens(schedule: Schedule): string {
    return (schedule.screenIds ?? []).map((id) => this.screenNames().get(id) ?? 'Tela')
      .sort((first, second) => first.localeCompare(second, 'pt-BR')).join(', ');
  }

  removeSchedule(schedule: Schedule): void {
    const projectId = this.projectId();
    if (!projectId || this.saving()) return;

    this.dialog.open<{ $implicit: Schedule }, Schedule, boolean>(this.removeScheduleDialog(), {
      data: schedule,
      role: 'alertdialog',
      panelClass: 'schedule-removal-dialog',
      ariaDescribedBy: 'remove-schedule-description',
    }).afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((confirmed) => {
      if (confirmed === true && !this.saving() && projectId === this.projectId()) {
        const running = schedule.runStatus === 'RUNNING';
        const request = running ? this.api.cancelRun(projectId, schedule.id) : this.api.removeSchedule(projectId, schedule.id);
        this.mutate(request, () => this.toast.show('success', running ? 'Cancelamento solicitado ao agente.' : 'Agendamento cancelado.'),
          'Não foi possível cancelar. Atualize a lista e tente novamente.');
      }
    });
  }

  private mutate<T>(request: Observable<T>, afterSave: (result: T) => void, failure = 'Falha ao salvar a alteração.'): void {
    this.saving.set(true);
    request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.saving.set(false)),
    ).subscribe({
      next: (result) => {
        afterSave(result);
        this.refresh();
      },
      error: (error: unknown) => this.toast.show('error', errorMessage(error, failure)),
    });
  }
}
