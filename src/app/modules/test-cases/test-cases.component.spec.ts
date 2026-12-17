import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';
import { WorkspaceComponent } from '../workspace/workspace.component';

async function setup(url: string) {
  const children = routes.find(route => route.path === '')!.children!;
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(children)],
  });
  const harness = await RouterTestingHarness.create();
  const page = await harness.navigateByUrl(url, WorkspaceComponent);
  const http = TestBed.inject(HttpTestingController);
  const api = environment.apiBaseUrl;
  http.expectOne(api + '/cypress').flush({ project: { id: 'project', name: 'evologCypress' } });
  http.expectOne(api + '/projects/project/workspace').flush({
    screens: [
      { id: 'loads', name: 'Cargas', sourceDirectory: 'cypress/e2e/modETMS/cargas' },
      { id: 'routes', name: 'Rotas', sourceDirectory: 'cypress/e2e/modETMS/rotas' },
    ],
    tests: [
      { id: '1', name: 'Consultar carga', screenId: 'loads', specPath: 'cypress/e2e/cargas.cy.ts', specAvailable: true },
      { id: '2', name: 'Criar carga', screenId: 'loads', specPath: 'cargas.cy.ts', specAvailable: false },
      { id: '3', name: 'Validar API', screenId: null, specPath: 'cypress/e2e/modAPI/get.cy.js', specAvailable: true },
    ],
    schedules: [],
  });
  harness.detectChanges();
  return { page, harness, http, view: harness.routeNativeElement! };
}

describe('Casos de teste em Specs', () => {
  it('abre a spec em página própria e mantém o filtro ao voltar', async () => {
    const { page, harness, http, view } = await setup('/specs');
    page.specSearch.set('Cargas');
    harness.detectChanges();
    const link = view.querySelector<HTMLAnchorElement>('.spec-files a')!;
    expect(link.getAttribute('href')).toBe('/specs?spec=1');
    await harness.navigateByUrl(link.getAttribute('href')!);
    harness.detectChanges();
    const request = http.expectOne(req => req.url.endsWith('/cypress/cases') && req.params.get('spec') === 'cypress/e2e/cargas.cy.ts');
    request.flush([
      { name: 'Filtro Usuário', suite: 'Filtros', line: 28, dynamic: false },
      { name: 'Exportar', suite: 'Ações', line: 66, dynamic: false },
    ]);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(view.querySelector('.page-heading h1')?.textContent).toBe('Casos de teste');
    expect(view.querySelectorAll('tbody tr')).toHaveLength(2);
    const input = view.querySelector('input')!;
    input.value = 'usuario';
    input.dispatchEvent(new Event('input'));
    harness.detectChanges();
    expect(view.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(view.querySelector('tbody')?.textContent).toContain('Filtro Usuário');
    await harness.navigateByUrl('/specs');
    expect(page.specSearch()).toBe('Cargas');
    http.verify();
  });

  it('mantém links antigos e informa quando não há arquivo', async () => {
    const { http, view } = await setup('/testes?tela=routes');
    expect(TestBed.inject(Router).url).toBe('/specs?tela=routes');
    expect(view.textContent).toContain('Rotas');
    expect(view.textContent).toContain('Nenhuma spec encontrada');
    http.verify();
  });

  it('não consulta o conteúdo de arquivos ausentes', async () => {
    const { http, view } = await setup('/specs?spec=2');
    expect(view.textContent).toContain('Spec ausente');
    http.verify();
  });
});
