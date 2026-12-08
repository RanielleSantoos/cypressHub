import { OverlayContainer } from '@angular/cdk/overlay';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { PdfReportPreviewComponent } from '../../components/pdf-report-preview/pdf-report-preview.component';
import { ReportDialogComponent } from './report-dialog/report-dialog.component';
import { ReportsComponent } from './reports.component';

@Component({ selector: 'hub-pdf-report-preview', template: '', host: { '[attr.data-url]': 'url()' } })
class PdfReportPreviewStub {
  readonly url = input.required<string>();
}

it('exibe somente PDFs, filtra por arquivo ou pasta e abre a prévia do relatório escolhido', () => {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });
  TestBed.overrideComponent(ReportDialogComponent, {
    remove: { imports: [PdfReportPreviewComponent] },
    add: { imports: [PdfReportPreviewStub] },
  });
  const fixture = TestBed.createComponent(ReportsComponent);
  const http = TestBed.inject(HttpTestingController);
  const url = environment.apiBaseUrl + '/cypress/reports';
  http.expectOne(url).flush([
    { id: 'html-id', path: 'index.html', updatedAt: '2026-11-18T13:00:00Z' },
    { id: 'pdf-id', path: 'Registro Inicial Carga.pdf', updatedAt: '2026-11-18T12:00:00Z' },
    { id: 'older-id', path: 'Execuções manuais/Outro relatório - 172768cb-38fb (1).PDF', filename: 'Outro relatório.PDF', updatedAt: '2026-11-18T11:00:00Z' },
  ]);
  fixture.detectChanges();
  const view: HTMLElement = fixture.nativeElement;
  const overlay = TestBed.inject(OverlayContainer).getContainerElement();
  expect(view.querySelector('h1')?.textContent).toBe('Relatórios');
  expect(view.textContent).not.toContain('index.html');
  expect(overlay.querySelector('hub-pdf-report-preview')).toBeNull();

  const rows = view.querySelectorAll('.report-list li');
  expect(Array.from(rows, (row) => row.querySelector('strong')?.textContent?.trim()))
    .toEqual(['Registro Inicial Carga.pdf', 'Outro relatório.PDF']);
  expect(rows[0].querySelector('a[download]')?.getAttribute('href')).toBe(url + '/pdf-id?download=true');
  expect(rows[1].querySelector('.report-folder')?.textContent?.trim()).toBe('Execuções manuais');
  expect(rows[1].querySelector('time')?.getAttribute('datetime')).toBe('2026-11-18T11:00:00Z');

  rows[1].querySelector('button')!.click();
  TestBed.tick();
  const dialog = overlay.querySelector('[role="dialog"]');
  expect(dialog?.querySelector('h2')?.textContent).toBe('Outro relatório.PDF');
  expect(dialog?.querySelector('hub-pdf-report-preview')?.getAttribute('data-url')).toBe(url + '/older-id');
  expect(dialog?.querySelector('a[download]')?.getAttribute('href')).toBe(url + '/older-id?download=true');
  expect(dialog?.querySelector('a[download]')?.getAttribute('download')).toBe('Outro relatório.PDF');
  dialog?.querySelector<HTMLButtonElement>('button[mat-dialog-close]')?.click();
  TestBed.tick();

  const search = view.querySelector<HTMLInputElement>('input[type="search"]')!;
  for (const query of ['relatorio', 'execucoes manuais']) {
    search.value = query;
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(view.querySelectorAll('.report-row')).toHaveLength(1);
    expect(view.querySelector('.report-row strong')?.textContent).toBe('Outro relatório.PDF');
    expect(view.querySelector('.report-count')?.textContent?.trim()).toBe('1 de 2 relatórios');
  }

  search.value = 'sem correspondência';
  search.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  expect(view.querySelector('.report-no-results h2')?.textContent).toBe('Nenhum PDF encontrado');
  view.querySelector<HTMLButtonElement>('.report-no-results button')!.click();
  fixture.detectChanges();
  expect(search.value).toBe('');
  expect(view.querySelectorAll('.report-row')).toHaveLength(2);
  http.verify();
});
