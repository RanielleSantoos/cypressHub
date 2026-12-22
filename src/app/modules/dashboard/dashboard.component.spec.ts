import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { DashboardComponent } from './dashboard.component';

it('mostra os indicadores e abre os detalhes da execução selecionada no gráfico', () => {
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
      runStartedAt: '2026-11-30T13:15:01Z', runFinishedAt: '2026-11-30T14:45:59Z',
      runStatus: 'FAILED', runSummary: { passed: 34, failed: 1, notRun: 2 },
    }, {
      id: 'previous-run', startAt: '2026-11-29T13:15:00Z', runStatus: 'PASSED',
    }, {
      id: 'running', startAt: '2026-11-30T15:15:00Z', runStartedAt: '2026-11-30T15:15:00Z', runStatus: 'RUNNING',
    }, {
      id: 'queued', startAt: '2026-11-30T16:15:00Z', runStatus: 'PENDING',
    }, {
      id: 'plan', startAt: '2026-12-01T13:15:00Z', runStatus: null,
    }],
  });
  fixture.detectChanges();
  const view: HTMLElement = fixture.nativeElement;
  expect(view.querySelector('.status-ok')?.textContent).toContain('Operacional');
  expect([...view.querySelectorAll('.metric-value')].map((value) => value.textContent?.trim())).toEqual(['126', '110']);
  expect(view.querySelector('#run-duration-title')?.textContent).toBe('Duração das execuções');
  expect([...view.querySelectorAll('.chart-axis span')].map((tick) => tick.textContent)).toEqual([
    '02:00:00', '01:30:00', '01:00:00', '00:30:00', '00:00:00',
  ]);
  const bars = view.querySelectorAll<HTMLButtonElement>('.chart-run');
  expect([...bars].map((bar) => bar.getAttribute('data-series'))).toEqual(['PASSED', 'FAILED', 'RUNNING']);
  expect(bars[0].querySelector('.chart-marker')).toBeTruthy();
  expect(bars[0].getAttribute('aria-label')).toContain('Sem duração registrada');
  expect(bars[1].getAttribute('aria-label')).toContain('Reprovada · 01:30:58');
  expect(bars[1].querySelector('.chart-bar')).toBeTruthy();
  expect(bars[2].querySelector('.chart-marker')).toBeTruthy();
  expect(view.querySelector('hub-execution-list')).toBeNull();

  bars[1].click();
  fixture.detectChanges();
  const details = view.querySelector<HTMLDetailsElement>('hub-execution-list details')!;
  expect(bars[1].getAttribute('aria-pressed')).toBe('true');
  expect(details.open).toBe(true);
  expect(details.querySelector('.execution-progress, .execution-complete')).toBeNull();
  expect(details.querySelector('summary')?.textContent).toContain('Cargas');
  expect(details.querySelector('[data-status="FAILED"]')?.textContent?.trim()).toBe('Reprovado');
  expect(details.querySelector('.execution-totals')?.textContent).toContain('34');

  bars[1].click();
  fixture.detectChanges();
  expect(view.querySelector('hub-execution-list')).toBeNull();
  http.verify();
});
