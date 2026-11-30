import { OverlayContainer } from '@angular/cdk/overlay';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { environment } from '../../environments/environment';
import { WorkspaceComponent } from './workspace.component';
import { Schedule } from './workspace.models';

const apiUrl = environment.apiBaseUrl;
const project = { id: 'project', name: 'evologCypress' };
const workspaceUrl = apiUrl + '/projects/' + project.id + '/workspace';
const screens = [
  { id: 'loads', name: 'Cargas', sourceDirectory: 'cypress/e2e/modETMS/Relatorios/cargas', route: null },
  { id: 'routes', name: 'Rotas', sourceDirectory: 'cypress/e2e/modETMS/Cadastros/rotas', route: null },
  { id: 'driver', name: 'Motoristas', sourceDirectory: 'cypress/e2e/modTracking/Cadastros/motoristas', route: null },
];

function setup(section: 'agenda' | 'execucoes' | 'telas', schedules: Schedule[] = []) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { data: { section, title: section } } } },
    ],
  });
  const fixture = TestBed.createComponent(WorkspaceComponent);
  const http = TestBed.inject(HttpTestingController);
  http.expectOne(apiUrl + '/cypress').flush({ project });
  http.expectOne(workspaceUrl).flush({ screens, tests: [], schedules });
  fixture.detectChanges();
  return { fixture, http };
}

describe('Exploração de telas e agendamentos', () => {
  it('exibe o mapa sem cadastro manual e mantém o filtro ao alternar lista e grade', () => {
    const { fixture, http } = setup('telas');
    const view: HTMLElement = fixture.nativeElement;
    expect(view.textContent).not.toContain('Nova tela');
    fixture.componentInstance.screenModuleFilter.set('folder:modETMS');
    fixture.detectChanges();
    expect(view.querySelectorAll('.screens-grid a')).toHaveLength(2);
    expect(view.textContent).not.toContain('Motoristas');

    view.querySelector<HTMLButtonElement>('[aria-label="Ver em lista"]')!.click();
    fixture.detectChanges();
    expect(view.querySelectorAll('.screens-list a')).toHaveLength(2);
    expect(view.querySelector('[aria-label="Ver em lista"]')?.getAttribute('aria-pressed')).toBe('true');
    http.verify();
  });

  it.each(['agenda', 'execucoes'] as const)('atualiza os resultados em %s sem recarregar a página', (section) => {
    vi.useFakeTimers();
    try {
      const schedule: Schedule = {
        id: 'schedule', startAt: '2026-11-30T13:15:00Z', recurrence: 'ONCE',
        screenId: null, screenIds: ['loads'], testId: null, browser: 'CHROME', reportDestinations: [],
        runStatus: 'RUNNING', runEnvironment: 'qas', runStartedAt: '2026-11-30T13:15:04Z',
      };
      const { fixture, http } = setup(section, [schedule]);
      const view: HTMLElement = fixture.nativeElement;
      if (section === 'execucoes') {
        expect(view.querySelector('a[href="/relatorios"]')?.textContent).toContain('Ver relatórios em PDF');
        expect(view.querySelector('form')).toBeNull();
      }
      const panel = view.querySelector('[aria-labelledby="executions-title"]')!;
      expect(panel.querySelector('[data-status="RUNNING"]')?.textContent).toContain('Executando');

      vi.advanceTimersByTime(5000);
      http.expectOne(workspaceUrl).flush({
        screens, tests: [], schedules: [{
          ...schedule, runStatus: 'FAILED',
          runSummary: {
            passed: 34, failed: 1, notRun: 1,
            failures: [{ name: 'Filtro Remetente', message: 'Nenhum registro encontrado.' }],
            notRunTests: ['Filtro Produto'],
          },
          reportEmailStatus: 'SENT',
        }],
      });
      fixture.detectChanges();

      expect(panel.querySelector('[data-status="FAILED"]')?.textContent).toContain('Falhou');
      const details = panel.querySelector('details')!;
      expect(details.open).toBe(false);
      expect(Array.from(details.querySelectorAll('summary .execution-totals strong'), (item) => item.textContent)).toEqual(['34', '1', '1']);
      details.open = true;
      expect(details.textContent).toContain('Filtro Remetente');
      expect(details.textContent).toContain('Nenhum registro encontrado.');
      expect(details.textContent).toContain('Filtro Produto');
      expect(details.textContent).toContain('E-mail · Concluído');
      http.verify();
    } finally {
      vi.useRealTimers();
    }
  });

  it('remove o agendamento somente após confirmar no modal', async () => {
    const { fixture, http } = setup('agenda', [{
      id: 'schedule', startAt: '2026-11-30T13:15:00Z', recurrence: 'ONCE',
      screenId: null, screenIds: ['loads'], testId: null, browser: 'CHROME', reportDestinations: [],
    }]);
    const view: HTMLElement = fixture.nativeElement;
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const removeButton = view.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!;
    const deleteRequest = { method: 'DELETE', url: workspaceUrl + '/schedules/schedule' };

    removeButton.click();
    TestBed.tick();
    const dialog = overlay.querySelector('[role="alertdialog"]')!;
    expect(dialog.closest('.schedule-removal-dialog')).not.toBeNull();
    expect(dialog.querySelector('h2')?.textContent).toBe('Remover agendamento?');
    expect(dialog.querySelector('mat-dialog-content')?.textContent).toContain('Cargas');
    http.expectNone(deleteRequest);

    dialog.querySelector('button')!.click();
    await expect.poll(() => overlay.querySelector('[role="alertdialog"]')).toBeNull();
    http.expectNone(deleteRequest);

    removeButton.click();
    TestBed.tick();
    overlay.querySelector<HTMLButtonElement>('[role="alertdialog"] button.danger-action')!.click();
    await expect.poll(() => overlay.querySelector('[role="alertdialog"]')).toBeNull();
    http.expectOne(deleteRequest).flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne(workspaceUrl).flush({ screens, tests: [], schedules: [] });
    fixture.detectChanges();

    expect(view.textContent).toContain('Agendamento removido.');
    http.verify();
  });

  it('permite combinar telas de menus do mesmo módulo no mesmo registro', () => {
    const { fixture, http } = setup('agenda');
    const view: HTMLElement = fixture.nativeElement;
    const component = fixture.componentInstance;
    component.selectScheduleModule('folder:modETMS');
    component.scheduleMenu.set('Relatorios');
    fixture.detectChanges();
    expect(view.querySelectorAll('.screen-choice-list input')).toHaveLength(1);
    expect(view.querySelector('.screen-choice-list .screen-choice')?.textContent).toContain('Cargas');
    view.querySelector<HTMLInputElement>('.screen-choice-list input')!.click();

    component.scheduleMenu.set('Cadastros');
    fixture.detectChanges();
    expect(view.querySelector('.screen-choice-list .screen-choice')?.textContent).toContain('Rotas');
    view.querySelector<HTMLInputElement>('.screen-choice-list input')!.click();
    component.scheduleDate = new Date(Date.now() + 3600000).toISOString();
    component.createSchedule();

    const request = http.expectOne({ method: 'POST', url: workspaceUrl + '/schedules' });
    expect(request.request.body.screenIds).toEqual(['loads', 'routes']);
    expect(request.request.body.browser).toBe('CHROME');
    expect(request.request.body.reportDestinations).toEqual([]);
    request.flush({});
    http.expectOne(workspaceUrl).flush({ screens, tests: [], schedules: [] });
    http.verify();
  });

  it('envia apenas os destinos marcados e mostra as preferências devolvidas pela API', async () => {
    const { fixture, http } = setup('agenda');
    const view: HTMLElement = fixture.nativeElement;
    const component = fixture.componentInstance;
    component.selectScheduleModule('folder:modETMS');
    component.toggleScheduleScreen('loads', true);
    component.scheduleDate = new Date(Date.now() + 3600000).toISOString();
    await fixture.whenStable();

    const browser = view.querySelector<HTMLSelectElement>('select[name="browser"]')!;
    browser.selectedIndex = 1;
    browser.dispatchEvent(new Event('change'));
    for (const destination of ['EMAIL', 'JIRA', 'CONFLUENCE', 'CONFLUENCE']) {
      view.querySelector<HTMLInputElement>(`input[value="${destination}"]`)!.click();
      fixture.detectChanges();
    }
    component.reportJiraUrl = 'https://evolog.atlassian.net/browse/EVOLOG-123';
    component.createSchedule();

    const request = http.expectOne({ method: 'POST', url: workspaceUrl + '/schedules' });
    expect(request.request.body.reportJiraUrl).toBe(component.reportJiraUrl);
    expect(request.request.body.browser).toBe('EDGE');
    expect(request.request.body.reportDestinations).toEqual(['EMAIL', 'JIRA']);
    const saved = { ...request.request.body, id: 'schedule', screenId: null, testId: null };
    request.flush(saved);
    http.expectOne(workspaceUrl).flush({ screens, tests: [], schedules: [saved] });
    fixture.detectChanges();
    expect(view.querySelector('[aria-labelledby="registered-schedules-title"]')?.textContent).toContain('Microsoft Edge · E-mail, Anexo no Jira');
    expect(view.querySelector<HTMLInputElement>('input[value="EMAIL"]')?.checked).toBe(false);
    http.verify();
  });
});
