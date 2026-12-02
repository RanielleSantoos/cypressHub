import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { expect, it } from 'vitest';
import { LoginComponent } from './login.component';

it('permite mostrar e ocultar a senha', () => {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(LoginComponent);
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

it('mantém as ações de entrada e recuperação na própria prévia', () => {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(LoginComponent);
  fixture.detectChanges();

  const view: HTMLElement = fixture.nativeElement;
  const status = view.querySelector('[role="status"]')!;
  const submit = new Event('submit', { bubbles: true, cancelable: true });
  view.querySelector('form')!.dispatchEvent(submit);
  fixture.detectChanges();
  expect(submit.defaultPrevented).toBe(true);
  expect(status.textContent).toContain('A autenticação estará disponível');

  view.querySelector<HTMLButtonElement>('.recovery')!.click();
  fixture.detectChanges();
  expect(status.textContent).toContain('A recuperação de senha estará disponível');
});
