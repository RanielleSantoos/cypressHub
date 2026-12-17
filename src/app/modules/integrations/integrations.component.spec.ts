import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';
import { HubAuth } from '../../services/hub-auth';
import { IntegrationsComponent } from './integrations.component';

const url = environment.apiBaseUrl + '/cypress';
const catalog = {
  project: { id: '9700ca86-ea96-4c20-95fb-9522a71f2665', name: 'evologCypress' },
  configured: true,
  specs: 0,
  screens: 0,
};

describe('Integrações do evologCypress', () => {
  it('abre o catálogo único pelos links antigos de projetos', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter(routes),
        { provide: HubAuth, useValue: { session: () => of({ mode: 'local' }), mode: () => 'local', profile: () => undefined } },
      ],
    });
    const harness = await RouterTestingHarness.create('/projetos');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(url).flush(catalog);
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/integracoes');
    expect(harness.routeNativeElement?.querySelector('nav a[href="/projetos"]')).toBeNull();
    expect(harness.routeNativeElement?.querySelector('.integration-header')?.textContent).toContain('evologCypress');
    http.verify();
  });

  it('sincroniza o catálogo do evologCypress e apresenta a contagem real', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      ],
    });
    const fixture = TestBed.createComponent(IntegrationsComponent);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne({ method: 'GET', url }).flush(catalog);
    fixture.detectChanges();
    const view: HTMLElement = fixture.nativeElement;
    const button = [...view.querySelectorAll('button')].find((item) => item.textContent?.includes('Sincronizar catálogo'));
    button?.click();
    http.expectOne({ method: 'POST', url: url + '/sync' }).flush({ ...catalog, specs: 126, screens: 110 });
    fixture.detectChanges();
    expect(view.textContent).toContain('evologCypress');
    expect(view.textContent).toContain('Catálogo atualizado com 126 specs disponíveis.');
    http.verify();
  });

  it('indica como configurar a origem antes da sincronização', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      ],
    });
    const fixture = TestBed.createComponent(IntegrationsComponent);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne({ method: 'GET', url }).flush({ ...catalog, configured: false });
    fixture.detectChanges();
    const view: HTMLElement = fixture.nativeElement;
    expect(view.textContent).toContain('CYPRESS_PROJECT_DIR');
    expect(view.querySelector('button')?.disabled).toBe(true);
    http.verify();
  });
});
