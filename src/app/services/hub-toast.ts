import { Component, Injectable, inject } from '@angular/core';
import { MAT_SNACK_BAR_DATA, MatSnackBar, MatSnackBarRef } from '@angular/material/snack-bar';

export type ToastKind = 'success' | 'warning' | 'error' | 'info';

const appearances: Record<ToastKind, { title: string; icon: string }> = {
  success: { title: 'Sucesso:', icon: '✓' },
  warning: { title: 'Atenção:', icon: '!' },
  error: { title: 'Erro:', icon: '×' },
  info: { title: 'Informação:', icon: 'i' },
};

interface ToastData {
  kind: ToastKind;
  message: string;
}

@Component({
  template: `
    <div class="hub-toast" [attr.data-kind]="data.kind">
      <span class="hub-toast-icon" aria-hidden="true">{{ appearance.icon }}</span>
      <div class="hub-toast-message">
        <strong>{{ appearance.title }}</strong>
        <p>{{ data.message }}</p>
      </div>
      <button type="button" class="hub-toast-close" (click)="ref.dismiss()" aria-label="Fechar notificação">×</button>
    </div>
  `,
  styles: `
    .hub-toast {
      --toast-accent: var(--success);
      display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center;
      gap: 10px; width: 100%; padding: 12px; color: var(--ink);
    }
    .hub-toast[data-kind="warning"] { --toast-accent: light-dark(#835900, #ffc107); }
    .hub-toast[data-kind="error"] { --toast-accent: var(--error); }
    .hub-toast[data-kind="info"] { --toast-accent: light-dark(var(--queued), #90c8ff); }
    .hub-toast-icon {
      display: grid; place-items: center; width: 22px; height: 22px; border: 1px solid currentColor;
      border-radius: 50%; color: var(--toast-accent); font-weight: 700; line-height: 1;
    }
    .hub-toast-message { display: grid; gap: 2px; overflow-wrap: anywhere; }
    .hub-toast-message strong { color: var(--toast-accent); font-size: .8125rem; text-transform: uppercase; }
    .hub-toast-message p { font-size: .875rem; line-height: 1.4; }
    .hub-toast-close {
      display: grid; place-items: center; align-self: start; width: 24px; height: 24px;
      border-radius: 4px; color: var(--muted); font-size: 1.125rem; line-height: 1; cursor: pointer;
    }
    .hub-toast-close:hover { background: var(--surface); color: var(--ink); }
  `,
})
class HubToastComponent {
  readonly data: ToastData = inject(MAT_SNACK_BAR_DATA);
  readonly ref = inject(MatSnackBarRef<HubToastComponent>);
  readonly appearance = appearances[this.data.kind];
}

@Injectable({ providedIn: 'root' })
export class HubToast {
  private readonly snackBar = inject(MatSnackBar);

  show(kind: ToastKind, message: string): void {
    this.snackBar.openFromComponent(HubToastComponent, {
      data: { kind, message },
      announcementMessage: message,
      politeness: kind === 'error' ? 'assertive' : 'polite',
      panelClass: 'hub-toast-panel',
      duration: kind === 'success' ? 4500 : 8000,
      horizontalPosition: 'end',
      verticalPosition: 'top',
    });
  }
}
