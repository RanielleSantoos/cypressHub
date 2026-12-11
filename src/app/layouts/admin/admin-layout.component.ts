import { DOCUMENT } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { IsActiveMatchOptions, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { finalize } from 'rxjs';
import { errorMessage } from '../../services/hub-api';
import { HubAuth } from '../../services/hub-auth';

const activeOptions: IsActiveMatchOptions = {
  paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored',
};

@Component({
  selector: 'hub-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.component.html',
})
export class AdminLayoutComponent {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  readonly auth = inject(HubAuth);
  readonly logoutError = signal('');
  readonly signingOut = signal(false);

  readonly menuOpen = signal(false);
  readonly sidebarDocked = signal(false);
  readonly dark = signal(this.document.documentElement.dataset['theme']
    ? this.document.documentElement.dataset['theme'] === 'dark'
    : (this.document.defaultView?.matchMedia('(prefers-color-scheme: dark)').matches ?? false));
  readonly activeOptions = activeOptions;
  readonly toggle = (open: boolean) => !open;

  readonly primaryLinks = [
    { path: '/', label: 'Dashboard', icon: 'overview-icon' },
    { path: '/projetos', label: 'evologCypress', icon: 'folder-icon' },
  ];

  readonly workspaceLinks = [
    { path: '/testes', label: 'Casos de teste', icon: 'test-icon' },
    { path: '/telas', label: 'Telas', icon: 'screen-icon' },
    { path: '/execucoes', label: 'Execuções', icon: 'play-icon' },
    { path: '/agendamentos', label: 'Agendamentos', icon: 'calendar-icon' },
    { path: '/relatorios', label: 'Relatórios', icon: 'report-icon' },
    { path: '/integracoes', label: 'Integrações', icon: 'connection-icon' },
    { path: '/configuracoes', label: 'Configurações', icon: 'settings-icon' },
  ];

  toggleTheme(): void {
    this.dark.update(this.toggle);
    this.document.documentElement.dataset['theme'] = this.dark() ? 'dark' : 'light';
  }

  logout(): void {
    if (this.signingOut()) return;
    this.signingOut.set(true);
    this.logoutError.set('');
    this.auth.logout().pipe(finalize(() => this.signingOut.set(false))).subscribe({
      next: () => void this.router.navigate(['/login']),
      error: (error: unknown) => this.logoutError.set(errorMessage(error, 'Não foi possível encerrar a sessão.')),
    });
  }
}
