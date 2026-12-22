import { DOCUMENT } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { menuModes, MenuMode, TemplateOptionsComponent } from './template-options.component';
import { IsActiveMatchOptions, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { finalize } from 'rxjs';
import { errorMessage } from '../../services/hub-api';
import { HubAuth } from '../../services/hub-auth';
import { HubToast } from '../../services/hub-toast';

const activeOptions: IsActiveMatchOptions = {
  paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored',
};

@Component({
  selector: 'hub-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TemplateOptionsComponent],
  templateUrl: './admin-layout.component.html',
  styleUrl: './admin-layout.component.css',
})
export class AdminLayoutComponent {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly toast = inject(HubToast);
  readonly auth = inject(HubAuth);
  readonly signingOut = signal(false);

  readonly menuOpen = signal(false);
  private readonly savedMode = this.document.defaultView?.localStorage.getItem('hub.menuMode');
  readonly mode = signal<MenuMode>(this.savedMode && Object.hasOwn(menuModes, this.savedMode)
    ? this.savedMode as MenuMode : 'push');
  readonly sidebarDocked = signal(this.mode() === 'dock' || this.mode() === 'over');
  readonly activeOptions = activeOptions;
  readonly toggle = (open: boolean) => !open;

  readonly workspaceLinks = [
    { path: '/specs', label: 'Specs', icon: 'screen-icon' },
    { path: '/execucoes', label: 'Execuções', icon: 'play-icon' },
    { path: '/agendamentos', label: 'Agendamentos', icon: 'calendar-icon' },
    { path: '/relatorios', label: 'Relatórios', icon: 'report-icon' },
    { path: '/integracoes', label: 'Integrações', icon: 'connection-icon' },
    { path: '/configuracoes', label: 'Configurações', icon: 'settings-icon' },
  ];

  saveMode(mode: MenuMode): void {
    this.mode.set(mode);
    this.sidebarDocked.set(mode === 'dock' || mode === 'over');
    this.closeMenu();
    this.document.defaultView?.localStorage.setItem('hub.menuMode', mode);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
    if (this.mode() === 'over') this.sidebarDocked.set(true);
  }

  logout(): void {
    if (this.signingOut()) return;
    this.signingOut.set(true);
    this.auth.logout().pipe(finalize(() => this.signingOut.set(false))).subscribe({
      next: () => void this.router.navigate(['/login']),
      error: (error: unknown) => this.toast.show('error', errorMessage(error, 'Não foi possível encerrar a sessão.')),
    });
  }
}
