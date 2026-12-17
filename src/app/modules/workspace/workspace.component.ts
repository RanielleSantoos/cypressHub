import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal, TemplateRef, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, interval, Observable, Subscription } from 'rxjs';
import { errorMessage, HubApi } from '../../services/hub-api';
import { ExecutionListComponent } from '../../components/execution-list/execution-list.component';
import { groupScreenMenus, groupScreens } from '../../shared/utils/screen-groups';
import { Recurrence, ReportDestination, RunCypress, Schedule, ScheduleBrowser, scheduleBrowserNames, ScheduleRunStatus, Workspace } from '../../models/workspace.models';

type Section = 'agenda' | 'execucoes' | 'telas';

const descriptions: Record<Section, string> = {
  agenda: 'Planeje as próximas execuções do projeto.',
  execucoes: 'Dispare testes sob demanda e acompanhe os resultados.',
  telas: 'Mapeie as telas da aplicação e encontre os testes relacionados.',
};

@Component({
  imports: [DatePipe, ExecutionListComponent, FormsModule, MatButtonModule, MatDialogModule, NgTemplateOutlet, RouterLink],
  templateUrl: './workspace.component.html',
})
export class WorkspaceComponent {
  private readonly api = inject(HubApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly removeScheduleDialog = viewChild.required<TemplateRef<{ $implicit: Schedule }>>('removeScheduleDialog');
  private workspaceRequest?: Subscription;

  readonly section = this.route.snapshot.data['section'] as Section;
  readonly immediateRun = this.section === 'execucoes';
  readonly title = this.route.snapshot.data['title'] as string;
  readonly description = descriptions[this.section];
  readonly projectId = signal('');
  readonly projectName = signal('');
  readonly projectLoading = signal(true);
  readonly projectError = signal('');
  readonly workspace = signal<Workspace | null>(null);
  readonly loading = signal(false);
  readonly loadError = signal('');
  readonly saving = signal(false);
  readonly actionError = signal('');
  readonly success = signal('');
  readonly executionRefreshFailed = signal(false);
  readonly screenModuleFilter = signal<string | null>(null);
  readonly screenView = signal<'grade' | 'lista'>('grade');
  readonly scheduleEditorOpen = signal(false);
  readonly schedulePeriod = signal<'upcoming' | 'previous'>('upcoming');
  readonly scheduleModuleId = signal<string | null>(null);
  readonly scheduleMenu = signal<string | null>(null);
  readonly scheduleScreenIds = signal<string[]>([]);

  readonly executionFilter = signal<ScheduleRunStatus | null>(null);
  readonly executionStatuses: { status: ScheduleRunStatus; label: string }[] = [
    { status: 'PENDING', label: 'Na fila' },
    { status: 'RUNNING', label: 'Executando' },
    { status: 'PASSED', label: 'Aprovadas' },
    { status: 'FAILED', label: 'Reprovadas' },
  ];

  readonly visibleSchedules = computed(() => {
    const now = Date.now();
    const showPrevious = this.schedulePeriod() === 'previous';
    const schedules = (this.workspace()?.schedules ?? []).filter(({ runStatus, recurrence, startAt }) => {
      if (runStatus === 'RUNNING') return false;
      const isPrevious = runStatus === 'PASSED' || runStatus === 'FAILED'
        || (!runStatus && recurrence === 'ONCE' && Date.parse(startAt) <= now);
      return showPrevious === isPrevious;
    });
    return showPrevious ? schedules.reverse() : schedules;
  });

  readonly executionTotals = computed(() => {
    const totals = { PENDING: 0, RUNNING: 0, PASSED: 0, FAILED: 0 };
    for (const schedule of this.workspace()?.schedules ?? []) {
      if (schedule.runStatus) totals[schedule.runStatus]++;
    }
    return totals;
  });

  readonly screenNames = computed(() => new Map(this.workspace()?.screens.map((screen) => [screen.id, screen.name])));
  readonly screenModules = computed(() => groupScreens(this.workspace()?.screens ?? []));
  readonly visibleScreenModules = computed(() => {
    const filter = this.screenModuleFilter();
    return this.screenModules().filter((module) => !filter || module.id === filter);
  });
  readonly visibleScreenCount = computed(() => this.visibleScreenModules().reduce((count, group) => count + group.screens.length, 0));
  readonly scheduleModule = computed(() => this.screenModules().find(({ id }) => id === this.scheduleModuleId()));
  readonly scheduleMenus = computed(() => groupScreenMenus(this.scheduleModule()?.screens ?? []));
  readonly visibleScheduleMenus = computed(() => {
    const filter = this.scheduleMenu();
    return this.scheduleMenus().filter((menu) => !filter || menu.name === filter);
  });
  readonly testsPerScreen = computed(() => {
    const counts = new Map<string, number | null>();
    for (const test of this.workspace()?.tests ?? []) {
      if (!test.screenId || (test.specPath && !test.specAvailable)) continue;
      const previous = counts.get(test.screenId);
      const count = test.specPath ? (test.caseCount ?? null) : 1;
      counts.set(test.screenId, previous === null || count === null ? null : (previous ?? 0) + count);
    }
    return counts;
  });

  readonly recurrenceNames: Record<Recurrence, string> = { ONCE: 'Uma vez', DAILY: 'Diária', WEEKLY: 'Semanal' };
  readonly browserNames = scheduleBrowserNames;
  readonly browsers: ScheduleBrowser[] = ['CHROME', 'EDGE', 'FIREFOX', 'ELECTRON'];
  readonly destinationNames: Record<ReportDestination, string> = {
    EMAIL: 'E-mail', JIRA: 'Publicar no Jira', CONFLUENCE: 'Confluence',
  };
  readonly destinations: ReportDestination[] = ['EMAIL', 'JIRA', 'CONFLUENCE'];
  readonly selectedDestinations = signal<ReportDestination[]>([]);

  scheduleDate = '';
  devJiraIssue = '';
  qaJiraIssue = '';
  scheduleRecurrence: Recurrence = 'ONCE';
  scheduleBrowser: ScheduleBrowser = 'CHROME';

  constructor() {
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
        this.projectName.set(project.name);
        this.refresh();
      },
      error: (error: unknown) => this.projectError.set(errorMessage(error, 'Falha ao carregar o projeto.')),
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

    this.workspaceRequest = this.api.workspace(projectId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        if (!background) this.loading.set(false);
      }),
    ).subscribe({
      next: (workspace) => {
        this.workspace.set(workspace);
        this.executionRefreshFailed.set(false);
        this.loadError.set('');
      },
      error: (error: unknown) => {
        if (background) this.executionRefreshFailed.set(true);
        else this.loadError.set(errorMessage(error, 'Falha ao carregar o espaço do projeto.'));
      },
    });
  }

  createSchedule(): void {
    if (this.immediateRun) return;
    const target = this.executionTarget();
    if (!target) return;
    const date = new Date(this.scheduleDate);
    if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
      this.actionError.set('Informe uma data e hora futuras.');
      return;
    }
    const schedule = { ...target, startAt: date.toISOString(), recurrence: this.scheduleRecurrence };
    this.mutate(this.api.createSchedule(this.projectId(), schedule), (saved) => {
      this.scheduleDate = '';
      this.resetExecutionTarget();

      if (saved.runStatus) {
        this.success.set('Agendamento registrado para execução.');
      } else if (schedule.recurrence === 'ONCE') {
        this.snackBar.open(
          'Agendamento salvo como planejamento. Configure o executor Cypress no backend para colocar novos agendamentos na fila.',
          'Fechar',
          { duration: 8000, horizontalPosition: 'end', verticalPosition: 'top' },
        );
      } else {
        this.success.set('Agendamento registrado como planejamento.');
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
      this.success.set('Execução adicionada à fila. Acompanhe o status na lista.');
    }, 'Falha ao solicitar a execução. Atualize a lista antes de tentar novamente.');
  }

  private executionTarget(): RunCypress | null {
    const screenIds = this.scheduleScreenIds();
    if (this.saving() || !this.projectId() || !this.scheduleModule() || !screenIds.length) return null;
    const devJiraUrl = this.jiraUrl(this.devJiraIssue);
    const qaJiraUrl = this.jiraUrl(this.qaJiraIssue);
    if ((this.needsDevJiraLink() || this.devJiraIssue.trim()) && !devJiraUrl) {
      this.actionError.set('Informe uma chave ou um link válido para o Jira do Dev.');
      return null;
    }
    if (this.qaJiraIssue.trim() && !qaJiraUrl) {
      this.actionError.set('Informe uma chave ou um link válido para o Jira do QA.');
      return null;
    }
    return {
      screenIds,
      browser: this.scheduleBrowser, reportDestinations: this.selectedDestinations(),
      ...(devJiraUrl && { reportJiraUrl: devJiraUrl }),
      ...(qaJiraUrl && { reportQaJiraUrl: qaJiraUrl }),
    };
  }

  private resetExecutionTarget(): void {
    this.devJiraIssue = '';
    this.qaJiraIssue = '';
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
    return 'Todos os testes do projeto';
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
        this.mutate(this.api.removeSchedule(projectId, schedule.id), () => this.success.set('Agendamento removido.'));
      }
    });
  }

  private mutate<T>(request: Observable<T>, afterSave: (result: T) => void, failure = 'Falha ao salvar a alteração.'): void {
    this.saving.set(true);
    this.actionError.set('');
    this.success.set('');
    request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.saving.set(false)),
    ).subscribe({
      next: (result) => {
        afterSave(result);
        this.refresh();
      },
      error: (error: unknown) => this.actionError.set(errorMessage(error, failure)),
    });
  }
}
