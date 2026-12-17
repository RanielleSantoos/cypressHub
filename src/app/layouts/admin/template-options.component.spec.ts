import { OverlayContainer } from '@angular/cdk/overlay';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, expect, it } from 'vitest';
import { AdminLayoutComponent } from './admin-layout.component';

afterEach(() => {
  localStorage.removeItem('hub.menuMode');
  localStorage.removeItem('DSTEMA');
  delete document.documentElement.dataset['theme'];
});

function setup() {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] });
  const fixture = TestBed.createComponent(AdminLayoutComponent);
  fixture.detectChanges();
  const view: HTMLElement = fixture.nativeElement;
  const overlay = TestBed.inject(OverlayContainer).getContainerElement();
  return { fixture, view, overlay };
}

it('exibe o perfil local com as ações do ETMS e sem inventar um e-mail', async () => {
  const { fixture, view, overlay } = setup();
  view.querySelector<HTMLButtonElement>('button.profile')!.click();
  await fixture.whenStable();
  const panel = overlay.querySelector<HTMLElement>('.hub-profile-panel')!;
  expect(panel.querySelector('.identity strong')?.textContent).toBe('Conta local');
  expect(panel.querySelector<HTMLButtonElement>('.copy')?.disabled).toBe(true);
  expect(Array.from(panel.querySelectorAll('a'), item => item.textContent?.trim())).toEqual(['Abrir Chamado', 'Sair']);
  expect(panel.querySelector('.exit')?.getAttribute('href')).toBe('/login');
});

it('mostra o sino sem comunicados antes da integração', async () => {
  const { fixture, view, overlay } = setup();
  view.querySelector<HTMLButtonElement>('[aria-label="Notificações"]')!.click();
  await fixture.whenStable();
  expect(overlay.querySelector('.empty-notifications')?.textContent).toContain('Nenhuma notificação no momento');
});

it('mantém o menu aberto até salvar o modo de visualização e permite alternar o tema', async () => {
  const { fixture, view, overlay } = setup();
  view.querySelector<HTMLButtonElement>('[aria-label="Visualização"]')!.click();
  await fixture.whenStable();
  const options = overlay.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]');
  expect(options).toHaveLength(4);
  options[2].click();
  await fixture.whenStable();
  expect(fixture.componentInstance.mode()).toBe('push');
  overlay.querySelector<HTMLElement>('.save')!.click();
  await fixture.whenStable();
  expect(fixture.componentInstance.mode()).toBe('over');
  expect(localStorage.getItem('hub.menuMode')).toBe('over');
  const theme = view.querySelector<HTMLButtonElement>('[aria-label="Tema escuro"]')!;
  theme.click();
  fixture.detectChanges();
  expect(localStorage.getItem('DSTEMA')).toBe(theme.getAttribute('aria-pressed') === 'true' ? 'D' : 'L');
});
