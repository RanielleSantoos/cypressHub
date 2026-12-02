import { DOCUMENT } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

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
}
