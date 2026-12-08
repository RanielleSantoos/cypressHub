import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { CypressReport, HubApi } from '../../../services/hub-api';
import { PdfReportPreviewComponent } from '../../../components/pdf-report-preview/pdf-report-preview.component';

@Component({
  imports: [MatButtonModule, MatDialogModule, PdfReportPreviewComponent],
  template: `
    <h2 mat-dialog-title>{{ fileName }}</h2>
    <mat-dialog-content>
      <hub-pdf-report-preview [url]="api.reportUrl(report.id)" />
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Fechar</button>
      <a mat-stroked-button [href]="api.reportUrl(report.id)" target="_blank" rel="noopener noreferrer">
        Abrir em nova aba
      </a>
      <a mat-flat-button [href]="api.reportDownloadUrl(report.id)" [attr.download]="fileName">Baixar PDF</a>
    </mat-dialog-actions>
  `,
  styles: `
    h2 { overflow-wrap: anywhere; }
    mat-dialog-actions { column-gap: 4px; }
  `,
})
export class ReportDialogComponent {
  protected readonly report = inject<CypressReport>(MAT_DIALOG_DATA);
  protected readonly api = inject(HubApi);
  protected readonly fileName = this.report.filename ?? this.report.path.slice(this.report.path.lastIndexOf('/') + 1);
}
