import { AppComponent } from '../../app.component';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { hubSessionInterceptor } from '../../services/hub-auth';
import { LoginComponent } from './login.component';

beforeEach(() => {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(withInterceptors([hubSessionInterceptor])), provideHttpClientTesting()],
  });
});

it.each([['D', 'dark'], ['L', 'light']])('aplica o tema %s antes de abrir o login', (saved, theme) => {
  localStorage.setItem('DSTEMA', saved);
  try {
    TestBed.createComponent(AppComponent);
    const fixture = TestBed.createComponent(LoginComponent);
    TestBed.inject(HttpTestingController).expectOne(environment.apiBaseUrl + '/auth/session')
      .flush({ mode: 'evolog', authenticated: false });
    fixture.detectChanges();
    expect(document.documentElement.dataset['theme']).toBe(theme);
    expect(fixture.nativeElement.querySelector('.login-brand .brand-lettering')).not.toBeNull();
  } finally {
    localStorage.removeItem('DSTEMA');
    delete document.documentElement.dataset['theme'];
  }
});

it('permite mostrar e ocultar a senha', () => {
  const fixture = TestBed.createComponent(LoginComponent);
  TestBed.inject(HttpTestingController).expectOne(environment.apiBaseUrl + '/auth/session')
    .flush({ mode: 'local', authenticated: false });
  fixture.detectChanges();

  const view: HTMLElement = fixture.nativeElement;
  const password = view.querySelector<HTMLInputElement>('#login-password')!;
  const toggle = view.querySelector<HTMLButtonElement>('.password-toggle')!;
  expect(password.type).toBe('password');

  toggle.click();
  fixture.detectChanges();
  expect(password.type).toBe('text');
  expect(toggle.getAttribute('aria-pressed')).toBe('true');

  toggle.click();
  fixture.detectChanges();
  expect(password.type).toBe('password');
  expect(toggle.getAttribute('aria-pressed')).toBe('false');
});

it('desativa autenticação corporativa no modo local', () => {
  const fixture = TestBed.createComponent(LoginComponent);
  const http = TestBed.inject(HttpTestingController);
  http.expectOne(environment.apiBaseUrl + '/auth/session').flush({ mode: 'local', authenticated: false });
  fixture.detectChanges();

  const view: HTMLElement = fixture.nativeElement;
  const status = view.querySelector('[role="status"]')!;
  const submit = new Event('submit', { bubbles: true, cancelable: true });
  view.querySelector('form')!.dispatchEvent(submit);
  fixture.detectChanges();
  expect(submit.defaultPrevented).toBe(true);
  expect(status.textContent).toContain('Login corporativo desativado');
  expect(view.querySelector<HTMLButtonElement>('.submit')?.disabled).toBe(true);
  http.expectNone(environment.apiBaseUrl + '/auth/login');

  view.querySelector<HTMLButtonElement>('.recovery')!.click();
  fixture.detectChanges();
  expect(status.textContent).toContain('canal corporativo do Evolog');
});

it('envia as credenciais à API e exibe a recusa do login', () => {
  const fixture = TestBed.createComponent(LoginComponent);
  const http = TestBed.inject(HttpTestingController);
  http.expectOne(environment.apiBaseUrl + '/auth/session').flush({ mode: 'evolog', authenticated: false });
  fixture.detectChanges();

  const view: HTMLElement = fixture.nativeElement;
  view.querySelector<HTMLInputElement>('#login-email')!.value = 'qa@example.test';
  view.querySelector<HTMLInputElement>('#login-password')!.value = 'senha-de-teste';
  view.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  fixture.detectChanges();

  const request = http.expectOne(environment.apiBaseUrl + '/auth/login');
  expect(request.request.method).toBe('POST');
  expect(request.request.withCredentials).toBe(true);
  expect(request.request.body).toEqual({ email: 'qa@example.test', password: 'senha-de-teste' });
  expect(view.querySelector<HTMLButtonElement>('.submit')?.disabled).toBe(true);
  request.flush({ messages: ['Credenciais inválidas.'] }, { status: 401, statusText: 'Unauthorized' });
  fixture.detectChanges();
  expect(view.querySelector('[role="status"]')?.textContent).toContain('Credenciais inválidas.');
});
