import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'hub-login',
  imports: [RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  readonly year = new Date().getFullYear();
  readonly passwordVisible = signal(false);
  readonly feedback = signal('');

  togglePassword(): void {
    this.passwordVisible.update(visible => !visible);
  }

  submit(event: Event): void {
    event.preventDefault();
    this.feedback.set('A autenticação estará disponível em uma próxima etapa.');
  }

  recoverPassword(): void {
    this.feedback.set('A recuperação de senha estará disponível em uma próxima etapa.');
  }
}
