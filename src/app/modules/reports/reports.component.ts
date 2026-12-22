import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { finalize } from 'rxjs';
import { CypressReport, errorMessage, HubApi } from '../../services/hub-api';
import { HubToast } from '../../services/hub-toast';
import { ReportDialogComponent } from './report-dialog/report-dialog.component';

@Component({
  imports: [DatePipe, MatButtonModule],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.css',
})
export class ReportsComponent {
  protected readonly api = inject(HubApi);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(HubToast);
  private readonly destroyRef = inject(DestroyRef);

  readonly reports = signal<CypressReport[]>([]);
  readonly query = signal('');
  readonly visibleReports = computed(() => {
    const search = this.query().trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');
    return this.reports().filter(({ filename, path }) => [filename ?? '', path].some((value) =>
      value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '').includes(search)));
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
      error: (error: unknown) => {
        const message = errorMessage(error, 'Falha ao consultar os relatórios.');
        this.error.set(message);
        if (this.reports().length) this.toast.show('error', message);
      },
    });
  }
}
