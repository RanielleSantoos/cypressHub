import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltip } from '@angular/material/tooltip';
import { ReportDeliveryStatus, Schedule, scheduleBrowserNames, ScheduleRunStatus, Workspace } from '../../models/workspace.models';
import { groupScreens } from '../../shared/utils/screen-groups';

@Component({
  selector: 'hub-execution-list',
  imports: [MatButtonModule, DatePipe, MatTooltip, NgTemplateOutlet],
  templateUrl: './execution-list.component.html',
})
export class ExecutionListComponent {
  readonly allowCancel = input(false);
  readonly saving = input(false);
  readonly cancel = output<Schedule>();
  readonly workspace = input.required<Workspace>();
  readonly limit = input<number>();
  readonly expandDetails = input(false);
  readonly showProgress = input(false);
  readonly status = input<ScheduleRunStatus | null>(null);

  readonly executions = computed(() => this.workspace().schedules
    .filter((schedule): schedule is Schedule & { runStatus: ScheduleRunStatus } => schedule.runStatus != null)
    .filter((schedule) => !this.status() || schedule.runStatus === this.status())
    .sort((first, second) => second.startAt.localeCompare(first.startAt))
    .slice(0, this.limit()));
  private readonly screensById = computed(() => new Map(groupScreens(this.workspace().screens)
    .flatMap((module) => module.screens.map(({ id, name }) => [id, { name, moduleName: module.name }] as const))));
  private readonly testsById = computed(() => new Map(this.workspace().tests.map((test) => [test.id, test])));

  readonly browserNames = scheduleBrowserNames;
  readonly executionStatusNames: Record<ScheduleRunStatus, string> = {
    PENDING: 'Na fila', RUNNING: 'Executando', PASSED: 'Aprovado', FAILED: 'Reprovado', CANCELLED: 'Cancelada',
  };
  readonly deliveryStatusNames: Record<ReportDeliveryStatus, string> = {
    PENDING: 'Na fila', SENDING: 'Processando', SENT: 'Concluído', FAILED: 'Falhou', SKIPPED: 'Não realizado',
  };

  executionError(schedule: Schedule): string {
    const failures = schedule.runSummary?.failures;
    return failures?.length
      ? failures.map(({ name, message }) => `${name}\n${message}`).join('\n\n')
      : schedule.runError ?? '';
  }

  executionTarget(schedule: Schedule): { title: string; screens: string; screenCount: number } {
    const test = schedule.testId ? this.testsById().get(schedule.testId) : undefined;
    const screenId = schedule.screenId ?? test?.screenId;
    const screenIds = schedule.screenIds?.length ? schedule.screenIds : screenId ? [screenId] : [];
    if (!screenIds.length) {
      return { title: schedule.testId ? test?.name ?? 'Teste' : 'Todos os testes', screens: '', screenCount: 0 };
    }

    const screensById = this.screensById();
    const screens = screenIds.map((id) => screensById.get(id));
    const moduleNames = new Set(screens.map((screen) => screen?.moduleName ?? 'Módulo não identificado'));
    return {
      title: [...moduleNames].sort((first, second) => first.localeCompare(second, 'pt-BR')).join(', '),
      screenCount: screens.length,
      screens: screens.map((screen) => screen?.name ?? 'Tela não identificada')
        .sort((first, second) => first.localeCompare(second, 'pt-BR')).join(', '),
    };
  }
}
