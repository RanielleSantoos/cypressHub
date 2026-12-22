import { DatePipe } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { MatTooltip } from '@angular/material/tooltip';
import { ExecutionListComponent } from '../execution-list/execution-list.component';
import { ScheduleRunStatus, Workspace } from '../../models/workspace.models';

type RunStatus = Exclude<ScheduleRunStatus, 'PENDING' | 'CANCELLED'>;
type ChartRun = { id: string; date: string; status: RunStatus; duration: number | null };

const statusNames: Record<RunStatus, string> = { PASSED: 'Aprovada', FAILED: 'Reprovada', RUNNING: 'Em execução' };
const tickSteps = [1, 2, 5, 10, 15, 30, 60, 120, 180, 300, 600, 900, 1800, 3600];

@Component({
  selector: 'hub-run-duration',
  imports: [DatePipe, ExecutionListComponent, MatTooltip],
  template: `
    @if (runs().length) {
      <ul class="chart-legend" aria-label="Status das execuções">
        <li data-series="PASSED">Aprovada</li>
        <li data-series="FAILED">Reprovada</li>
        <li data-series="RUNNING">Em execução</li>
        @if (hasUntimedRuns()) { <li class="legend-untimed">Sem duração registrada</li> }
      </ul>
      <div class="chart-scroll">
        <div class="chart" [style.--run-count]="runs().length">
          <div class="chart-axis" aria-hidden="true">
            @for (tick of ticks(); track tick) { <span>{{ durationLabel(tick) }}</span> }
          </div>
          <ol class="chart-series" aria-label="Últimas execuções em ordem cronológica">
            @for (run of runs(); track run.id) {
              <li>
                <button type="button" class="chart-run" [attr.data-series]="run.status"
                  [attr.aria-pressed]="selectedId() === run.id"
                  [attr.aria-label]="(run.date | date:'dd/MM/yyyy HH:mm') + ' · ' + runLabel(run)"
                  [matTooltip]="runLabel(run)" matTooltipPosition="below"
                  (click)="selectedId.set(selectedId() === run.id ? null : run.id)">
                  <span class="chart-track" [style.--bar-height]="barHeight(run.duration)" aria-hidden="true">
                    @if (run.duration !== null) {
                      <span class="chart-bar"></span>
                      <span class="chart-value">{{ durationLabel(run.duration) }}</span>
                    } @else {
                      <span class="chart-marker"></span>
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
    :host { display: block; min-width: 0; }
    .chart-legend { display: flex; flex-wrap: wrap; gap: 6px 16px; margin-block: 14px 2px; color: var(--muted); font-size: .875rem; }
    .chart-legend li { display: inline-flex; align-items: center; gap: 6px; }
    .chart-legend li::before { content: ''; width: 9px; height: 9px; border-radius: 50%; background: var(--series); }
    .chart-legend .legend-untimed::before { border: 2px solid var(--muted); }
    .chart-scroll { overflow-x: auto; padding: 0 6px 6px; }
    .chart {
      --plot-height: 11rem;
      display: grid;
      grid-template-columns: max-content minmax(0, 1fr);
      gap: 10px;
      min-width: calc(var(--run-count) * 3.25rem + 4.5rem);
      padding-block-start: 2.25rem;
    }
    .chart-axis {
      display: grid;
      grid-template-rows: repeat(4, 1fr) 0;
      align-items: start;
      justify-items: end;
      height: var(--plot-height);
      color: var(--muted);
      font-size: .75rem;
      font-variant-numeric: tabular-nums;
    }
    .chart-axis span { translate: 0 -50%; }
    .chart-series {
      display: grid;
      grid-template-columns: repeat(var(--run-count), minmax(0, 1fr));
      background: repeating-linear-gradient(to bottom, var(--line) 0 1px, transparent 1px 25%) top / 100% var(--plot-height) no-repeat;
    }
    .chart-run { display: grid; grid-template-rows: var(--plot-height) auto; gap: 8px; width: 100%; height: 100%; border-radius: 8px; cursor: pointer; }
    .chart-run:is(:hover, :focus-visible, [aria-pressed="true"]) { background: color-mix(in srgb, var(--muted) 7%, transparent); }
    .chart-track { position: relative; display: grid; place-items: end center; border-bottom: 1px solid var(--line); }
    .chart-bar { width: 8px; height: var(--bar-height); min-height: 3px; border-radius: 5px; background: var(--series); }
    .chart-run[aria-pressed="true"] .chart-bar { width: 12px; }
    .chart-marker { width: 9px; height: 9px; border: 2px solid var(--series); border-radius: 50%; }
    .chart-value {
      display: none;
      position: absolute;
      bottom: calc(var(--bar-height) + 5px);
      left: 50%;
      translate: -50% 0;
      z-index: 1;
      padding: 2px 4px;
      border: 1px solid var(--series);
      border-radius: 5px;
      background: var(--surface);
      font-size: .75rem;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .chart-run:is(:hover, :focus-visible, [aria-pressed="true"]) .chart-value { display: block; }
    .chart-run time { padding-bottom: 4px; color: var(--muted); font-size: .75rem; line-height: 1.25; font-variant-numeric: tabular-nums; }
    [data-series="PASSED"] { --series: light-dark(#218464, #54c89d); }
    [data-series="FAILED"] { --series: light-dark(#bb4d4c, #e87976); }
    [data-series="RUNNING"] { --series: var(--accent); }
    @media (max-width: 680px) { .chart { --plot-height: 9rem; } }
  `,
})
export class RunDurationComponent {
  readonly workspace = input.required<Workspace>();
  readonly selectedId = signal<string | null>(null);
  readonly runs = computed(() => this.workspace().schedules.flatMap((schedule): ChartRun[] => {
    const { runStatus, runStartedAt, runFinishedAt } = schedule;
    if (!runStatus || runStatus === 'PENDING' || runStatus === 'CANCELLED') return [];

    const startedAt = Date.parse(runStartedAt ?? '');
    const elapsed = Date.parse(runFinishedAt ?? '') - startedAt;
    return [{
      id: schedule.id,
      date: runStartedAt && Number.isFinite(startedAt) ? runStartedAt : schedule.startAt,
      status: runStatus,
      duration: runStatus !== 'RUNNING' && elapsed >= 0 ? Math.ceil(elapsed / 1_000) : null,
    }];
  }).sort((first, second) => Date.parse(second.date) - Date.parse(first.date)).slice(0, 10).reverse());
  readonly hasUntimedRuns = computed(() => this.runs().some(({ duration }) => duration === null));
  private readonly tickStep = computed(() => {
    const minimum = Math.max(1, ...this.runs().map(({ duration }) => (duration ?? 0) / 4));
    return tickSteps.find((step) => step >= minimum) ?? Math.ceil(minimum / 3600) * 3600;
  });
  readonly ticks = computed(() => {
    if (this.runs().every(({ duration }) => duration === null)) return [];
    return [4, 3, 2, 1, 0].map((tick) => tick * this.tickStep());
  });
  readonly selection = computed(() => {
    const workspace = this.workspace();
    const selectedId = this.selectedId();
    if (!this.runs().some(({ id }) => id === selectedId)) return null;
    const schedule = workspace.schedules.find(({ id }) => id === selectedId);
    return schedule ? { ...workspace, schedules: [schedule] } : null;
  });

  barHeight(duration: number | null): string {
    return `${100 * (duration ?? 0) / (4 * this.tickStep())}%`;
  }

  durationLabel(seconds: number): string {
    const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
    return parts.map((part) => String(part).padStart(2, '0')).join(':');
  }

  runLabel(run: ChartRun): string {
    return statusNames[run.status] + ' · ' + (run.duration === null ? 'Sem duração registrada' : this.durationLabel(run.duration));
  }
}
