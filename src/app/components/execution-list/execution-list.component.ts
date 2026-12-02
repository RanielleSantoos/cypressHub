import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { MatTooltip } from '@angular/material/tooltip';
import { ReportDeliveryStatus, Schedule, scheduleBrowserNames, ScheduleRunStatus, Workspace } from '../../models/workspace.models';

@Component({
  selector: 'hub-execution-list',
  imports: [DatePipe, MatTooltip, NgTemplateOutlet],
  templateUrl: './execution-list.component.html',
})
export class ExecutionListComponent {
  readonly workspace = input.required<Workspace>();
  readonly limit = input<number>();
  readonly expandDetails = input(false);
  readonly status = input<ScheduleRunStatus | null>(null);

  readonly executions = computed(() => this.workspace().schedules
    .filter((schedule): schedule is Schedule & { runStatus: ScheduleRunStatus } => schedule.runStatus != null)
    .filter((schedule) => !this.status() || schedule.runStatus === this.status())
    .sort((first, second) => second.startAt.localeCompare(first.startAt))
    .slice(0, this.limit()));
  private readonly screenNames = computed(() => new Map(this.workspace().screens.map(({ id, name }) => [id, name])));
  private readonly testNames = computed(() => new Map(this.workspace().tests.map(({ id, name }) => [id, name])));

  readonly browserNames = scheduleBrowserNames;
  readonly executionStatusNames: Record<ScheduleRunStatus, string> = {
    PENDING: 'Na fila', RUNNING: 'Executando', PASSED: 'Aprovado', FAILED: 'Reprovado',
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

  executionTitle(schedule: Schedule): string {
    const screenIds = schedule.screenIds?.length ? schedule.screenIds : schedule.screenId ? [schedule.screenId] : [];
    const screenNames = this.screenNames();
    if (screenIds.length) {
      return screenIds.map((id) => screenNames.get(id) ?? 'Tela')
        .sort((first, second) => first.localeCompare(second, 'pt-BR')).join(', ');
    }
    if (schedule.testId) return this.testNames().get(schedule.testId) ?? 'Teste';
    return 'Todos os testes do projeto';
  }
}
