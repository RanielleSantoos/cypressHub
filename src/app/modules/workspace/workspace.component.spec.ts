import { OverlayContainer } from '@angular/cdk/overlay';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatTooltipHarness } from '@angular/material/tooltip/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { WorkspaceComponent } from './workspace.component';
import { Schedule, TestCase } from '../../models/workspace.models';

const apiUrl = environment.apiBaseUrl;
const project = { id: 'project', name: 'evologCypress' };
const workspaceUrl = apiUrl + '/projects/' + project.id + '/workspace';
const screens = [
  { id: 'loads', name: 'Cargas', sourceDirectory: 'cypress/e2e/modETMS/Relatorios/cargas', route: null },
  { id: 'routes', name: 'Rotas', sourceDirectory: 'cypress/e2e/modETMS/Cadastros/rotas', route: null },
  { id: 'driver', name: 'Motoristas', sourceDirectory: 'cypress/e2e/modTracking/Cadastros/motoristas', route: null },
];

function setup(section: 'agenda' | 'execucoes' | 'specs', schedules: Schedule[] = [], tests: TestCase[] = []) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})), snapshot: { data: { section, title: section } } } },
    ],
  });
  const fixture = TestBed.createComponent(WorkspaceComponent);
  const http = TestBed.inject(HttpTestingController);
  http.expectOne(apiUrl + '/cypress').flush({ project });
  http.expectOne(workspaceUrl).flush({ screens, tests, schedules });
  fixture.detectChanges();
  return { fixture, http };
}

describe('Exploração de specs e agendamentos', () => {
  it('soma os casos das specs de todas as abas no cartão da tela', () => {
    const dir = screens[0].sourceDirectory;
    const { fixture, http } = setup('specs', [], [
      { id: 'inbound', name: 'Entrada', screenId: 'loads', specPath: dir + '/inbound.cy.js', specAvailable: true, caseCount: 7 },
      { id: 'outbound', name: 'Saída', screenId: 'loads', specPath: dir + '/outbound.cy.js', specAvailable: true, caseCount: 11 },
      { id: 'archived', name: 'Arquivada', screenId: 'loads', specPath: dir + '/old.cy.js', specAvailable: false, caseCount: 5 },
    ]);
    const view: HTMLElement = fixture.nativeElement;
    expect(view.querySelector('[aria-label="Consultar testes de Cargas"] .state-tag')?.textContent).toContain('18 testes');
    http.verify();
  });

  it('exibe o mapa sem cadastro manual e mantém o filtro ao alternar lista e grade', () => {
    const { fixture, http } = setup('specs');
    const view: HTMLElement = fixture.nativeElement;
    expect(view.textContent).not.toContain('Nova tela');
    fixture.componentInstance.screenModuleFilter.set('folder:modETMS');
    fixture.detectChanges();
    expect(view.querySelectorAll('.screens-grid .spec-action')).toHaveLength(2);
    expect(view.textContent).not.toContain('Motoristas');

    view.querySelector<HTMLButtonElement>('[aria-label="Ver em lista"]')!.click();
    fixture.detectChanges();
    expect(view.querySelectorAll('.screens-list .spec-action')).toHaveLength(2);
    expect(view.querySelector('[aria-label="Ver em lista"]')?.getAttribute('aria-pressed')).toBe('true');
    http.verify();
  });

  it('busca specs sem tela, combina filtros e restaura o catálogo', () => {
    const { fixture, http } = setup('specs', [], [
      { id: 'api', name: 'Autenticação', screenId: null, specPath: 'cypress/e2e/modAPI/login.cy.ts', specAvailable: true, caseCount: 2 },
      { id: 'old', name: 'Antiga', screenId: 'loads', specPath: screens[0].sourceDirectory + '/old.cy.js', specAvailable: false, caseCount: 3 },
    ]);
    const view: HTMLElement = fixture.nativeElement;
    const page = fixture.componentInstance;
    page.specSearch.set('autenticacao');
    fixture.detectChanges();
    expect(view.querySelector('.spec-files')?.textContent).toContain('login.cy.ts');
    expect(view.querySelectorAll('.spec-action')).toHaveLength(1);
    page.availability.set('missing');
    fixture.detectChanges();
    expect(view.textContent).toContain('Nenhuma spec encontrada');
    page.specSearch.set('OLD.CY');
    fixture.detectChanges();
    expect(view.querySelector('.missing')?.textContent).toContain('Ausente');
    view.querySelector<HTMLButtonElement>('.screen-toolbar button')!.click();
    fixture.detectChanges();
    expect(page.visibleSpecCount()).toBe(2);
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

      if (section === 'agenda') {
        expect(panel.querySelector('.execution-row')).toBeNull();
        expect(panel.textContent).toContain('Nenhum teste em execução.');
        http.verify();
        return;
      }
      expect(panel.querySelector('[data-status="FAILED"]')?.textContent?.trim()).toBe('Reprovado');
      const details = panel.querySelector('details')!;
      expect(details.open).toBe(false);
      expect(Array.from(details.querySelectorAll('summary .execution-totals strong'), (item) => item.textContent)).toEqual(['34', '1', '1']);
      details.open = true;
      expect(details.textContent).toContain('Filtro Remetente');
      expect(details.textContent).not.toContain('Nenhum registro encontrado.');
      expect(details.textContent).toContain('Filtro Produto');
      expect(details.querySelector('.execution-metadata [data-status="SENT"]')?.textContent?.trim()).toBe('Concluído');
      http.verify();
    } finally {
      vi.useRealTimers();
    }
  });

  it('mostra os agendamentos atuais por padrão e permite consultar os anteriores', () => {
    vi.useFakeTimers();
    try {
      const past = new Date(Date.now() - 3600000).toISOString();
      const upcoming = new Date(Date.now() + 1000).toISOString();
      const queued: Schedule = {
        id: 'pending', startAt: past, recurrence: 'ONCE',
        screenId: null, screenIds: ['loads'], testId: null, browser: 'CHROME', reportDestinations: [], runStatus: 'PENDING',
      };
      const schedules: Schedule[] = [
        queued,
        { ...queued, id: 'running', runStatus: 'RUNNING', screenIds: ['routes'] },
        { ...queued, id: 'approved', runStatus: 'PASSED', screenIds: ['driver'] },
        { ...queued, id: 'failed', runStatus: 'FAILED', screenIds: ['driver'] },
        { ...queued, id: 'recurring', recurrence: 'WEEKLY', runStatus: null },
        { ...queued, id: 'planned', runStatus: null, startAt: upcoming },
      ];
      const { fixture, http } = setup('agenda', schedules);
      const view: HTMLElement = fixture.nativeElement;
      const labels = () => Array.from(view.querySelectorAll('.schedule-record .execution-status'), (item) => item.textContent);
      const [upcomingButton, previousButton] = view.querySelectorAll<HTMLButtonElement>('.schedule-period button');
      expect(upcomingButton.getAttribute('aria-pressed')).toBe('true');
      expect(labels()).toEqual(['Na fila', 'Planejado', 'Planejado']);

      vi.advanceTimersByTime(5000);
      http.expectOne(workspaceUrl).flush({ screens, tests: [], schedules });
      fixture.detectChanges();

      expect(labels()).toEqual(['Na fila', 'Planejado']);

      previousButton.click();
      fixture.detectChanges();
      expect(previousButton.getAttribute('aria-pressed')).toBe('true');
      expect(labels()).toEqual(['Horário passou sem execução', 'Reprovada', 'Aprovada']);
      expect(view.querySelectorAll('.execution-row')).toHaveLength(1);
      expect(view.querySelector('.execution-title')?.textContent).toBe('Rotas');

      upcomingButton.click();
      fixture.detectChanges();
      expect(labels()).toEqual(['Na fila', 'Planejado']);
      http.verify();
    } finally {
      vi.useRealTimers();
    }
  });

  it('filtra a lista ao clicar em um cartão de Execuções', () => {
    const schedule: Schedule = {
      id: 'passed', startAt: '2026-11-30T13:15:00Z', recurrence: 'ONCE',
      screenId: null, screenIds: ['loads'], testId: null, browser: 'CHROME', reportDestinations: [], runStatus: 'PASSED',
    };
    const { fixture, http } = setup('execucoes', [schedule, { ...schedule, id: 'failed', runStatus: 'FAILED' }]);
    const view: HTMLElement = fixture.nativeElement;
    const passed = view.querySelector<HTMLButtonElement>('button[data-status="PASSED"]')!;
    passed.click();
    fixture.detectChanges();
    expect(passed.getAttribute('aria-pressed')).toBe('true');
    expect(view.querySelectorAll('.execution-row')).toHaveLength(1);
    expect(view.querySelector('.execution-row [data-status="PASSED"]')).not.toBeNull();
    passed.click();
    fixture.detectChanges();
    expect(view.querySelectorAll('.execution-row')).toHaveLength(2);
    http.verify();
  });

  it('envia uma execução sob demanda pela API sem data ou frequência', async () => {
    const { fixture, http } = setup('execucoes');
    const view: HTMLElement = fixture.nativeElement;
    const toggle = view.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
    expect(toggle.textContent).toContain('Executar agora');
    toggle.click();
    fixture.detectChanges();
    const form = view.querySelector<HTMLFormElement>('#schedule-editor form')!;
    expect(form.querySelector('[name="date"], [name="recurrence"]')).toBeNull();

    await fixture.whenStable();
    const module = form.querySelector<HTMLSelectElement>('select[name="module"]')!;
    module.selectedIndex = 1;
    module.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const screen = Array.from(form.querySelectorAll<HTMLLabelElement>('.screen-choice-list label'))
      .find((label) => label.textContent?.includes('Cargas'))!;
    screen.querySelector('input')!.click();
    view.querySelector<HTMLButtonElement>('button[data-status="FAILED"]')!.click();
    await fixture.whenStable();
    const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(submit.disabled).toBe(false);
    submit.click();
    fixture.detectChanges();
    expect(submit.disabled).toBe(true);

    const request = http.expectOne({ method: 'POST', url: apiUrl + '/cypress/runs' });
    expect(request.request.body).toEqual({ screenIds: ['loads'], browser: 'CHROME', reportDestinations: [] });
    http.expectNone(workspaceUrl + '/schedules');
    const run: Schedule = {
      id: 'run', startAt: new Date().toISOString(), recurrence: 'ONCE', browser: 'CHROME',
      screenIds: ['loads'], screenId: null, testId: null, runStatus: 'PENDING',
    };
    request.flush(run, { status: 202, statusText: 'Accepted' });
    http.expectOne(workspaceUrl).flush({ screens, tests: [], schedules: [run] });
    fixture.detectChanges();
    expect(view.querySelector('#schedule-editor')).toBeNull();
    expect(view.querySelector('.success-notice')?.textContent).toContain('Execução adicionada à fila');
    expect(view.querySelector('.execution-row [data-status="PENDING"]')).not.toBeNull();
    http.verify();
  });

  it('expande o formulário de agendamento quando solicitado', () => {
    const { fixture, http } = setup('agenda');
    const view: HTMLElement = fixture.nativeElement;
    const panel = view.querySelector<HTMLElement>('#schedule-editor')!;
    const toggle = view.querySelector<HTMLButtonElement>('[aria-controls="schedule-editor"]')!;
    expect(panel.hidden).toBe(true);
    toggle.click();
    fixture.detectChanges();
    expect(panel.hidden).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    http.verify();
  });

  it('distingue os anexos confirmados do comentário que falhou', () => {
    const { fixture, http } = setup('execucoes', [{
      id: 'jira', startAt: '2026-11-30T13:15:00Z', recurrence: 'ONCE',
      screenId: null, screenIds: ['loads'], testId: null, browser: 'CHROME', reportDestinations: ['JIRA'],
      runStatus: 'PASSED', reportPublishStatus: 'FAILED',
      reportJiraAttachmentStatus: 'SENT', reportJiraCommentStatus: 'FAILED',
    }]);
    const view: HTMLElement = fixture.nativeElement;
    const metadata = view.querySelector('.execution-metadata')!;
    expect(metadata.querySelector('[data-status="SENT"]')?.textContent).toContain('PDFs anexados');
    expect(metadata.querySelector('[data-status="FAILED"]')?.textContent).toContain('Falhou');
    http.verify();
  });

  it('mostra cada mensagem de erro na dica do seu status', async () => {
    const { fixture, http } = setup('execucoes', [{
      id: 'schedule', startAt: '2026-11-30T13:15:00Z', recurrence: 'ONCE',
      screenId: null, screenIds: ['loads'], testId: null, browser: 'CHROME', reportDestinations: ['EMAIL'],
      runStatus: 'FAILED', runError: 'Falha ao iniciar o Cypress.',
      reportEmailStatus: 'FAILED', reportEmailError: 'Não foi possível enviar o relatório.',
    }]);
    const view: HTMLElement = fixture.nativeElement;
    const details = view.querySelector('details')!;
    const loader = TestbedHarnessEnvironment.loader(fixture);
    const resultTooltip = await loader.getHarness(MatTooltipHarness.with({ ancestor: 'summary' }));
    expect(await resultTooltip.isOpen()).toBe(false);
    await resultTooltip.show();
    expect(await resultTooltip.getTooltipText()).toBe('Falha ao iniciar o Cypress.');
    expect(details.open).toBe(false);
    await resultTooltip.hide();

    details.open = true;
    const emailTooltip = await loader.getHarness(MatTooltipHarness.with({ ancestor: '.execution-metadata' }));
    expect(await emailTooltip.isOpen()).toBe(false);
    await emailTooltip.show();
    expect(await emailTooltip.getTooltipText()).toBe('Não foi possível enviar o relatório.');
    http.verify();
  });

  it('remove o agendamento somente após confirmar no modal', async () => {
    const { fixture, http } = setup('agenda', [{
      id: 'schedule', startAt: new Date(Date.now() + 3600000).toISOString(), recurrence: 'ONCE',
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
    const issue = view.querySelector<HTMLInputElement>('input[name="devJiraIssue"]')!;
    expect(issue.required).toBe(true);
    component.devJiraIssue = 'https://externo.example/browse/EVOLOG-123';
    component.createSchedule();
    http.expectNone({ method: 'POST', url: workspaceUrl + '/schedules' });

    component.devJiraIssue = 'https://evolog.atlassian.net/browse/evolog-123?source=copy';
    expect(component.jiraUrl(component.devJiraIssue)).toBe('https://evolog.atlassian.net/browse/EVOLOG-123');
    component.devJiraIssue = ' evolog-123 ';
    const qa = view.querySelector<HTMLInputElement>('input[name="qaJiraIssue"]')!;
    expect(qa.required).toBe(false);
    component.qaJiraIssue = 'https://evolog.atlassian.net/browse/EVOLOG-456';
    component.createSchedule();

    const request = http.expectOne({ method: 'POST', url: workspaceUrl + '/schedules' });
    expect(request.request.body.reportJiraUrl).toBe('https://evolog.atlassian.net/browse/EVOLOG-123');
    expect(request.request.body.reportQaJiraUrl).toBe('https://evolog.atlassian.net/browse/EVOLOG-456');
    expect(request.request.body.browser).toBe('EDGE');
    expect(request.request.body.reportDestinations).toEqual(['EMAIL', 'JIRA']);
    const saved = { ...request.request.body, id: 'schedule', screenId: null, testId: null };
    vi.useFakeTimers();
    try {
      request.flush(saved);
      http.expectOne(workspaceUrl).flush({ screens, tests: [], schedules: [saved] });
      fixture.detectChanges();
      const overlay = TestBed.inject(OverlayContainer).getContainerElement();
      expect(view.querySelector('.success-notice')).toBeNull();
      expect(overlay.querySelector('mat-snack-bar-container')?.textContent).toContain('Agendamento salvo como planejamento');

      await vi.advanceTimersByTimeAsync(8500);
      expect(overlay.querySelector('mat-snack-bar-container')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
    const registered = view.querySelector('[aria-labelledby="registered-schedules-title"]');
    expect(registered?.textContent).toContain('Microsoft Edge · E-mail, Publicar no Jira');
    expect(registered?.querySelector('a')?.getAttribute('href')).toBe(saved.reportJiraUrl);
    expect(Array.from(registered?.querySelectorAll('a') ?? [], (link) => link.textContent))
      .toEqual(['Dev · EVOLOG-123', 'QA · EVOLOG-456']);
    expect(view.querySelector<HTMLInputElement>('input[value="EMAIL"]')?.checked).toBe(false);
    http.verify();
  });
});
