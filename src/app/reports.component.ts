import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { finalize } from 'rxjs';
import { CypressReport, errorMessage, HubApi } from './hub-api';
import { ReportDialogComponent } from './report-dialog.component';

@Component({
  imports: [DatePipe, MatButtonModule],
  template: `
    <section class="page-heading workflow-heading">
      <div>
        <h1>Relatórios</h1>
        <p>Resultados do evologCypress, incluindo execuções manuais.</p>
      </div>
      <button mat-stroked-button type="button" (click)="refresh()" [disabled]="loading()">Atualizar relatórios</button>
    </section>

    @if (error()) {
      <p class="notice error-notice" role="alert">{{ error() }}</p>
    }
    @if (loading() && !reports().length) {
      <p class="panel empty-state" role="status">Carregando relatórios…</p>
    } @else if (reports().length) {
      <section class="panel report-library" aria-labelledby="report-library-title">
        <div class="panel-heading report-library-heading">
          <div>
            <h2 id="report-library-title">Arquivos PDF</h2>
            <p class="muted" aria-live="polite">{{ visibleReports().length }} de {{ reports().length }} relatórios</p>
          </div>
          <label class="field report-search">
            <span>Buscar relatório</span>
            <input #search type="search" [value]="query()" (input)="query.set(search.value)" placeholder="Nome ou pasta do arquivo">
          </label>
        </div>
        <ul class="report-grid" aria-label="Relatórios disponíveis">
          @for (report of visibleReports(); track report.id) {
            @let split = report.path.lastIndexOf('/');
            <li class="report-card">
              <span class="feature-icon" aria-hidden="true"><span class="nav-icon report-icon"></span></span>
              <div class="report-details">
                <strong>{{ report.path.slice(split + 1) }}</strong>
                @if (split >= 0) { <code class="source-path">{{ report.path.slice(0, split) }}</code> }
                <time [attr.datetime]="report.updatedAt">Atualizado em {{ report.updatedAt | date:'dd/MM/yyyy HH:mm' }}</time>
              </div>
              <div class="report-card-actions">
                <button mat-stroked-button type="button" aria-haspopup="dialog" (click)="open(report)"
                  [attr.aria-label]="'Visualizar PDF ' + report.path">Visualizar</button>
                <a mat-button [href]="api.reportDownloadUrl(report.id)" download
                  [attr.aria-label]="'Baixar PDF ' + report.path">Baixar PDF</a>
              </div>
            </li>
          } @empty {
            <li class="inner-empty collection-empty">Nenhum relatório corresponde à busca.</li>
          }
        </ul>
      </section>
    } @else if (!error()) {
      <section class="panel inner-empty">
        <h2>Nenhum relatório encontrado</h2>
        <p>Adicione um PDF a <code>cypress/relatorios</code> e atualize a lista.</p>
      </section>
    }
  `,
  styles: `
    .report-library-heading { align-items: end; margin-bottom: 16px; }
    .report-search { flex: 0 1 320px; }
    .report-grid { display: grid; }
    .report-card {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 12px;
      padding: 14px 8px;
      border-top: 1px solid var(--line);
    }
    .report-card:hover, .report-card:focus-within { background: var(--subtle); }
    .report-details { display: grid; gap: 3px; overflow-wrap: anywhere; }
    .report-details strong { font-size: .9375rem; font-weight: 680; }
    .report-details time { color: var(--muted); font-size: .875rem; font-variant-numeric: tabular-nums; }
    .report-card-actions { display: flex; flex-wrap: wrap; gap: 4px; }
    @media (max-width: 860px) {
      .report-card { grid-template-columns: auto minmax(0, 1fr); }
      .report-card-actions { grid-column: 2; }
    }
    @media (max-width: 520px) {
      .report-search { flex-basis: 100%; }
      .report-card { padding-inline: 0; }
    }
  `,
})
export class ReportsComponent {
  protected readonly api = inject(HubApi);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly reports = signal<CypressReport[]>([]);
  readonly query = signal('');
  readonly visibleReports = computed(() => {
    const search = this.query().trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');
    return this.reports().filter(({ path }) =>
      path.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '').includes(search));
  });
  readonly loading = signal(false);
  readonly error = signal('');

  constructor() {
    this.refresh();
  }

  open(report: CypressReport): void {
    this.dialog.open(ReportDialogComponent, {
      data: report,
      panelClass: 'report-dialog',
      width: 'min(1080px, calc(100vw - 24px))',
      maxWidth: 'none',
      maxHeight: 'calc(100dvh - 24px)',
      autoFocus: 'first-heading',
    });
  }

  refresh(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.cypressReports().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: (reports) => this.reports.set(reports.filter((report) => /\.pdf$/i.test(report.path))),
      error: (error: unknown) => this.error.set(errorMessage(error, 'Falha ao consultar os relatórios.')),
    });
  }
}
