import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { expect, it } from 'vitest';
import { environment } from '../environments/environment';
import { DashboardComponent } from './dashboard.component';

it('mostra a saúde da API, o catálogo e os resultados recentes com os detalhes recolhidos', () => {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const fixture = TestBed.createComponent(DashboardComponent);
  const http = TestBed.inject(HttpTestingController);
  const projectId = '9700ca86-ea96-4c20-95fb-9522a71f2665';
  http.expectOne(environment.apiBaseUrl + '/health').flush({ status: 'ok' });
  http.expectOne(environment.apiBaseUrl + '/cypress').flush({
    project: { id: projectId, name: 'evologCypress' },
    configured: true,
    specs: 126,
    screens: 110,
  });
  http.expectOne(`${environment.apiBaseUrl}/projects/${projectId}/workspace`).flush({
    screens: [{ id: 'loads', name: 'Cargas' }], tests: [], schedules: [{
      id: 'run', startAt: '2026-11-30T13:15:00Z', screenIds: ['loads'], browser: 'CHROME',
      runStatus: 'FAILED', runSummary: { passed: 34, failed: 1, notRun: 2 },
    }, {
      id: 'plan', startAt: '2026-12-01T13:15:00Z', runStatus: null,
    }],
  });
  fixture.detectChanges();
  const view: HTMLElement = fixture.nativeElement;
  expect(view.querySelector('.status-ok')?.textContent).toContain('Operacional');
  expect([...view.querySelectorAll('.metric-value')].map((value) => value.textContent?.trim())).toEqual(['126', '110']);
  const rows = view.querySelectorAll<HTMLDetailsElement>('hub-execution-list details');
  expect(rows).toHaveLength(1);
  expect(rows[0].open).toBe(false);
  expect(rows[0].querySelector('summary')?.textContent).toContain('Cargas');
  expect(rows[0].querySelector('[data-status="FAILED"]')?.textContent).toContain('Falhou');
  expect(Array.from(rows[0].querySelectorAll('summary .execution-totals strong'), (item) => item.textContent))
    .toEqual(['34', '1', '2']);
  http.verify();
});
