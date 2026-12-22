import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { HubAuth } from '../../services/hub-auth';
import { HubToast } from '../../services/hub-toast';

export const menuModes = { push: 'Push', dock: 'Docked', over: 'Over Content', slide: 'Slide' };
export type MenuMode = keyof typeof menuModes;

@Component({
  selector: 'app-template-options',
  imports: [MatMenuModule, RouterLink],
  templateUrl: './template-options.component.html',
  styleUrl: './template-options.component.css',
})
export class TemplateOptionsComponent {
  private readonly document = inject(DOCUMENT);
  private readonly toast = inject(HubToast);
  readonly auth = inject(HubAuth);
  readonly mode = input.required<MenuMode>();
  readonly modeChange = output<MenuMode>();
  readonly signOut = output<void>();
  readonly signingOut = input(false);
  readonly modes = Object.entries(menuModes) as [MenuMode, string][];
  readonly draft = signal<MenuMode>('push');
  readonly copyState = signal<'idle' | 'copied' | 'error'>('idle');
  private readonly host = this.document.location.hostname;
  readonly environment = ['localhost', '127.0.0.1', '[::1]'].includes(this.host)
    ? 'LOCAL' : this.host.match(/(?:^|[.-])(qas|dev|hml|beta)(?:[.-]|$)/i)?.[1].toUpperCase();
  readonly account = computed(() => {
    const name = this.auth.profile()?.name?.trim();
    if (!name) return this.auth.mode() === 'evolog'
      ? { full: 'Conta Evolog', short: 'Conta Evolog', initials: 'EV' }
      : { full: 'Conta local', short: 'Conta local', initials: 'CL' };
    const [first, second] = name.split(/\s+/);
    const initial = second?.match(/^\p{L}/u)?.[0].toUpperCase() ?? '';
    return { full: name, short: initial ? first + ' ' + initial + '.' : first, initials: first[0].toUpperCase() + initial };
  });
  readonly dark = signal(this.document.documentElement.dataset['theme'] === 'dark' ||
    (!this.document.documentElement.dataset['theme'] && !!this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)').matches));

  async copyEmail(): Promise<void> {
    const email = this.auth.profile()?.email;
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      this.copyState.set('copied');
      this.toast.show('success', 'E-mail copiado.');
    } catch {
      this.copyState.set('error');
      this.toast.show('error', 'Não foi possível copiar o e-mail.');
    }
  }

  toggleTheme(): void {
    this.dark.update(value => !value);
    this.document.documentElement.dataset['theme'] = this.dark() ? 'dark' : 'light';
    try {
      this.document.defaultView?.localStorage.setItem('DSTEMA', this.dark() ? 'D' : 'L');
    } catch {
      // O tema permanece ativo nesta sessão mesmo se o navegador bloquear o armazenamento.
    }
  }
}
