import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { finalize, interval } from 'rxjs';
import { CypressCatalog, errorMessage, HubApi } from '../../services/hub-api';
import { RunDurationComponent } from '../../components/run-duration/run-duration.component';
import { Workspace } from '../../models/workspace.models';

@Component({
  imports: [RunDurationComponent, MatButtonModule, RouterLink],
  template: `
    <section class="page-heading workflow-heading">
      <div>
        <h1>Dashboard</h1>
        <p>Catálogo e operação do projeto evologCypress.</p>
      </div>
      <div class="dashboard-actions">
        <button mat-stroked-button type="button" (click)="refresh()"
          [disabled]="health() === 'checking' || catalogLoading()">Atualizar indicadores</button>
        <a mat-flat-button routerLink="/agendamentos">Abrir Agendamentos</a>
      </div>
    </section>

    <div class="metric-grid" aria-label="Indicadores do projeto">
      <section class="panel metric">
        <h2>Specs disponíveis</h2>
        @if (catalog(); as data) { <p class="metric-value">{{ data.specs }}</p> }
        @else { <p class="metric-text">{{ catalogLoading() ? 'Carregando…' : 'Indisponível' }}</p> }
      </section>
      <section class="panel metric">
        <h2>Telas catalogadas</h2>
        @if (catalog(); as data) { <p class="metric-value">{{ data.screens }}</p> }
        @else { <p class="metric-text">{{ catalogLoading() ? 'Carregando…' : 'Indisponível' }}</p> }
      </section>
      <section class="panel metric">
        <h2>Saúde da API</h2>
        <div aria-live="polite">
          @switch (health()) {
            @case ('ok') { <p class="metric-text status-ok"><span class="status-dot"></span>Operacional</p> }
            @case ('error') { <p class="metric-text status-error"><span class="status-dot"></span>Indisponível</p> }
            @default { <p class="muted">Verificando…</p> }
          }
        </div>
      </section>
    </div>

    <section class="panel dashboard-duration" aria-labelledby="run-duration-title">
      <div class="panel-heading">
        <div>
          <h2 id="run-duration-title">Duração das execuções</h2>
          <p class="muted">Tempo total de cada uma das últimas 10 execuções do Cypress.</p>
        </div>
        <a mat-stroked-button routerLink="/execucoes">Ver execuções</a>
      </div>
      @if (executionError()) {
        <p class="notice error-notice" role="alert">{{ executionError() }}</p>
      }
      @if (executionWorkspace(); as workspace) {
        <hub-run-duration [workspace]="workspace" />
      } @else if (catalogLoading() || executionsLoading()) {
        <p class="inner-empty" role="status">Carregando execuções…</p>
      }
    </section>
  `,
})
export class DashboardComponent {
  private readonly api = inject(HubApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly health = signal<'checking' | 'ok' | 'error'>('checking');
  readonly catalogLoading = signal(true);
  readonly catalog = signal<CypressCatalog | null>(null);
  readonly executionWorkspace = signal<Workspace | null>(null);
  readonly executionsLoading = signal(false);
  readonly executionError = signal('');

  constructor() {
    this.refresh();
    interval(5_000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.refreshExecutions());
  }

  refresh(): void {
    this.health.set('checking');
    this.catalogLoading.set(true);
    this.api.health().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ status }) => this.health.set(status === 'ok' ? 'ok' : 'error'),
      error: () => this.health.set('error'),
    });
    this.api.cypressCatalog().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.catalogLoading.set(false)),
    ).subscribe({
      next: (catalog) => {
        this.catalog.set(catalog);
        this.refreshExecutions();
      },
      error: (error: unknown) => {
        this.catalog.set(null);
        this.executionError.set(errorMessage(error, 'Falha ao carregar o projeto para consultar as execuções.'));
      },
    });
  }

  private refreshExecutions(): void {
    const projectId = this.catalog()?.project.id;
    if (!projectId || this.executionsLoading()) return;

    this.executionsLoading.set(true);
    this.api.workspace(projectId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.executionsLoading.set(false)),
    ).subscribe({
      next: (workspace) => {
        this.executionWorkspace.set(workspace);
        this.executionError.set('');
      },
      error: (error: unknown) => this.executionError.set(errorMessage(error, 'Falha ao consultar as execuções.')),
    });
  }
}
