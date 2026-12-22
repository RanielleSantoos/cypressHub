import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { errorMessage } from '../../services/hub-api';
import { HubAuth } from '../../services/hub-auth';
import { HubToast } from '../../services/hub-toast';

@Component({
  selector: 'hub-login',
  imports: [RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  private readonly router = inject(Router);
  private readonly toast = inject(HubToast);
  private readonly destroy = inject(DestroyRef);
  readonly auth = inject(HubAuth);

  readonly year = new Date().getFullYear();
  readonly passwordVisible = signal(false);
  readonly feedback = signal('');
  readonly pending = signal(false);

  constructor() {
    this.auth.session().pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: ({ mode, authenticated }) => {
        if (authenticated) void this.router.navigateByUrl('/');
        if (mode === 'local') this.feedback.set('Login corporativo desativado neste ambiente.');
      },
      error: (error: unknown) => this.feedback.set(errorMessage(error, 'Não foi possível consultar a sessão.')),
    });
  }

  togglePassword(): void {
    this.passwordVisible.update(visible => !visible);
  }

  submit(event: Event, email: HTMLInputElement, password: HTMLInputElement): void {
    event.preventDefault();
    if (this.pending() || this.auth.mode() !== 'evolog') return;

    this.feedback.set('');
    this.pending.set(true);
    this.auth.login(email.value, password.value).pipe(
      takeUntilDestroyed(this.destroy),
      finalize(() => this.pending.set(false)),
    ).subscribe({
      next: () => {
        password.value = '';
        void this.router.navigateByUrl('/');
      },
      error: (error: unknown) => this.toast.show('error', errorMessage(error, 'Não foi possível entrar.')),
    });
  }

  recoverPassword(): void {
    this.toast.show('info', 'Recupere sua senha pelo canal corporativo do Evolog.');
  }
}
