import { OverlayContainer } from '@angular/cdk/overlay';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { afterEach, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { WorkspaceComponent } from '../workspace/workspace.component';
import { OperationsComponent } from './operations.component';

afterEach(() => localStorage.removeItem('hub.executionDefaults'));

it('salva as preferências e aplica os padrões aos novos agendamentos e disparos', async () => {
  const data = { title: 'Configurações', section: '' };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: ActivatedRoute, useValue: { snapshot: { data } } },
    ],
  });
  const settings = TestBed.createComponent(OperationsComponent);
  settings.detectChanges();
  await settings.whenStable();
  const view: HTMLElement = settings.nativeElement;
  expect(view.textContent).not.toContain('No modo local');
  const saveButton = () => view.querySelector<HTMLButtonElement>('button[type="submit"]');
  expect(saveButton()).toBeNull();
  const selectPreference = (field: string, value: string) => {
    const select = view.querySelector<HTMLSelectElement>('select[name="' + field + '"]')!;
    select.value = Array.from(select.options).find((option) => option.text === value)!.value;
    select.dispatchEvent(new Event('change'));
    settings.detectChanges();
  };
  selectPreference('browser', 'Mozilla Firefox');
  expect(saveButton()).not.toBeNull();
  selectPreference('browser', 'Google Chrome');
  expect(saveButton()).toBeNull();
  selectPreference('recurrence', 'Semanal');
  expect(saveButton()).not.toBeNull();
  selectPreference('browser', 'Mozilla Firefox');
  saveButton()!.click();
  settings.detectChanges();
  expect(saveButton()).toBeNull();
  expect(view.textContent).not.toContain('Preferências salvas');
  const overlay = TestBed.inject(OverlayContainer).getContainerElement();
  const toast = overlay.querySelector('.hub-toast-panel')!;
  expect(toast.querySelector('strong')?.textContent).toBe('Sucesso:');
  expect(toast.querySelector('p')?.textContent).toBe('Preferências salvas');
  toast.querySelector<HTMLButtonElement>('button[aria-label="Fechar notificação"]')!.click();
  settings.destroy();

  const http = TestBed.inject(HttpTestingController);
  const project = { id: 'project' };
  const api = environment.apiBaseUrl;
  const workspaceUrl = api + '/projects/' + project.id + '/workspace';
  const screen = { id: 'loads', name: 'Cargas', sourceDirectory: 'cypress/e2e/modETMS/relatorios/cargas' };
  const workspace = { screens: [screen], tests: [], schedules: [] };
  const startAt = new Date(Date.now() + 86_400_000).toISOString();

  for (const section of ['agenda', 'execucoes']) {
    data.section = section;
    const fixture = TestBed.createComponent(WorkspaceComponent);
    http.expectOne(api + '/cypress').flush({ project });
    http.expectOne((request) => request.url === (section === 'agenda' ? workspaceUrl : workspaceUrl + '/executions')).flush(workspace);
    fixture.componentInstance.selectScheduleModule('folder:modETMS');
    fixture.componentInstance.toggleScheduleScreen(screen.id, true);

    if (section === 'agenda') {
      fixture.componentInstance.scheduleDate = startAt;
      fixture.componentInstance.createSchedule();
      const request = http.expectOne({ method: 'POST', url: workspaceUrl + '/schedules' });
      expect(request.request.body).toEqual({
        screenIds: [screen.id], browser: 'FIREFOX', reportDestinations: [], recurrence: 'WEEKLY', startAt,
      });
      request.flush({ runStatus: null });
    } else {
      fixture.componentInstance.runNow();
      const request = http.expectOne({ method: 'POST', url: api + '/cypress/runs' });
      expect(request.request.body).toEqual({ screenIds: [screen.id], browser: 'FIREFOX', reportDestinations: [] });
      request.flush({ runStatus: 'PENDING' });
    }
    http.expectOne((request) => request.url === (section === 'agenda' ? workspaceUrl : workspaceUrl + '/executions')).flush(workspace);
    fixture.destroy();
  }
  http.verify();
});
