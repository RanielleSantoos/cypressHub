import { DatePipe } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { MatTooltip } from '@angular/material/tooltip';
import { ExecutionListComponent } from './execution-list.component';
import { RunSummary, ScheduleRunStatus, Workspace } from './workspace.models';

type Metric = 'duration' | 'tests';
type ChartRun = {
  id: string;
  date: string;
  status: ScheduleRunStatus;
  duration: number;
  tests: number;
  summary?: RunSummary | null;
};

@Component({
  selector: 'hub-run-history',
  imports: [DatePipe, ExecutionListComponent, MatTooltip],
  template: `
    @if (runs().length) {
      <div class="chart-toolbar">
        <div class="view-switch" role="group" aria-label="Métrica do gráfico">
          <button type="button" [attr.aria-pressed]="metric() === 'duration'" (click)="metric.set('duration')">Duração</button>
          <button type="button" [attr.aria-pressed]="metric() === 'tests'" (click)="metric.set('tests')">Testes</button>
        </div>
        <div class="chart-legend">
          <span data-series="PASSED">{{ metric() === 'duration' ? 'Aprovada' : 'Aprovados' }}</span>
          <span data-series="FAILED">{{ metric() === 'duration' ? 'Reprovada' : 'Reprovados' }}</span>
          @if (metric() === 'tests') { <span data-series="NOT_RUN">Não executados</span> }
        </div>
      </div>
      <div class="chart-scroll" aria-label="Dez execuções mais recentes, em ordem cronológica">
        <div class="chart" [style.--run-count]="runs().length">
          <div class="chart-axis" aria-hidden="true">
            @if (maximum() > 0) {
              <span>{{ metric() === 'duration' ? durationLabel(maximum()) : maximum() }}</span>
              <span>0</span>
            }
          </div>
          <ol class="chart-series">
            @for (run of runs(); track run.id) {
              <li>
                <button type="button" class="chart-run" [attr.aria-pressed]="selectedId() === run.id"
                  [attr.aria-label]="(run.date | date:'dd/MM/yyyy HH:mm') + ' · ' + runLabel(run)"
                  [matTooltip]="runLabel(run)" (click)="selectedId.set(selectedId() === run.id ? null : run.id)">
                  <span class="chart-track" aria-hidden="true">
                    @if (run[metric()] > 0) {
                      <span class="chart-bar" [style.height.%]="100 * run[metric()] / maximum()">
                        @if (metric() === 'duration') {
                          <span [attr.data-series]="run.status"></span>
                        } @else if (run.summary; as result) {
                          @if (result.notRun) { <span data-series="NOT_RUN" [style.flex-grow]="result.notRun"></span> }
                          @if (result.failed) { <span data-series="FAILED" [style.flex-grow]="result.failed"></span> }
                          @if (result.passed) { <span data-series="PASSED" [style.flex-grow]="result.passed"></span> }
                        }
                      </span>
                    } @else {
                      <span class="chart-marker" [attr.data-series]="run.status"></span>
                    }
                  </span>
                  <time [attr.datetime]="run.date">{{ run.date | date:'dd/MM' }}<br>{{ run.date | date:'HH:mm' }}</time>
                </button>
              </li>
            }
          </ol>
        </div>
      </div>
      @if (selection(); as detail) {
        <hub-execution-list [workspace]="detail" [expandDetails]="true" />
      }
    } @else {
      <p class="inner-empty">Nenhuma execução disponível para o gráfico.</p>
    }
  `,
  styles: `
    .chart-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin: 14px 0; }
    .chart-toolbar .view-switch button { width: auto; padding-inline: 12px; }
    .chart-legend { display: flex; flex-wrap: wrap; gap: 6px 14px; color: var(--muted); font-size: .875rem; }
    .chart-legend span { display: inline-flex; align-items: center; gap: 6px; }
    .chart-legend span::before { content: ''; width: 10px; height: 10px; border-radius: 3px; background: var(--series); }
    .chart-scroll { overflow-x: auto; padding: 4px; }
    .chart { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 6px; width: 100%; min-width: calc(var(--run-count) * 3rem + 3rem); }
    .chart-axis { display: flex; flex-direction: column; align-items: end; justify-content: space-between; height: 11rem; color: var(--muted); font-size: .75rem; }
    .chart-series {
      display: grid;
      grid-template-columns: repeat(var(--run-count), minmax(0, 1fr));
      background: repeating-linear-gradient(to bottom, var(--line) 0 1px, transparent 1px calc(100% / 4)) top / 100% 11rem no-repeat;
    }
    .chart-run { display: grid; grid-template-rows: 11rem auto; gap: 5px; width: 100%; border-radius: 7px; cursor: pointer; }
    .chart-run:hover, .chart-run[aria-pressed="true"] { background: var(--accent-soft); }
    .chart-track { display: flex; justify-content: center; align-items: end; border-bottom: 1px solid var(--line); }
    .chart-bar { display: flex; flex-direction: column; width: min(60%, 2.75rem); overflow: hidden; border-radius: 5px 5px 0 0; }
    .chart-bar span { flex: 1 1 0; background: var(--series); }
    .chart-marker { width: min(60%, 2.75rem); height: 3px; border-radius: 4px; background: var(--series); }
    .chart-run time { padding-bottom: 3px; color: var(--muted); font-size: .75rem; line-height: 1.25; font-variant-numeric: tabular-nums; }
    [data-series="PASSED"] { --series: light-dark(#218464, #54c89d); }
    [data-series="FAILED"] { --series: light-dark(#bb4d4c, #e87976); }
    [data-series="NOT_RUN"] { --series: light-dark(#737a87, #929baa); }
    [data-series="RUNNING"] { --series: var(--accent); }
  `,
})
export class RunHistoryComponent {
  readonly workspace = input.required<Workspace>();
  readonly metric = signal<Metric>('duration');
  readonly selectedId = signal<string | null>(null);
  readonly runs = computed(() => this.workspace().schedules.flatMap((schedule): ChartRun[] => {
    const { runStatus, runStartedAt, runFinishedAt, runSummary } = schedule;
    if (!runStatus || runStatus === 'PENDING') return [];
    const elapsed = Date.parse(runFinishedAt ?? '') - Date.parse(runStartedAt ?? '');
    return [{
      id: schedule.id, date: runStartedAt ?? schedule.startAt, status: runStatus, summary: runSummary,
      duration: elapsed > 0 ? Math.max(1, Math.round(elapsed / 1_000)) : 0,
      tests: runSummary ? runSummary.passed + runSummary.failed + runSummary.notRun : 0,
    }];
  }).sort((first, second) => second.date.localeCompare(first.date)).slice(0, 10).reverse());
  readonly maximum = computed(() => Math.max(0, ...this.runs().map((run) => run[this.metric()])));
  readonly selection = computed(() => {
    const workspace = this.workspace();
    const schedule = workspace.schedules.find(({ id }) => id === this.selectedId());
    return schedule && this.runs().some(({ id }) => id === schedule.id) ? { ...workspace, schedules: [schedule] } : null;
  });

  durationLabel(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    return minutes ? minutes + ' min ' + seconds % 60 + ' s' : seconds + ' s';
  }

  runLabel(run: ChartRun): string {
    const status = { PENDING: 'Na fila', RUNNING: 'Executando', PASSED: 'Aprovada', FAILED: 'Reprovada' }[run.status];
    const metric = this.metric() === 'duration'
      ? (run.duration ? this.durationLabel(run.duration) : 'Duração indisponível')
      : (run.summary ? [run.summary.passed + ' aprovados', run.summary.failed + ' reprovados', run.summary.notRun + ' não executados'].join(' · ') : 'Resultado indisponível');
    return status + ' · ' + metric;
  }
}
