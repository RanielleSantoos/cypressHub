import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { scheduleBrowserNames, scheduleBrowsers, scheduleRecurrenceNames, scheduleRecurrences } from '../../models/workspace.models';
import { ExecutionDefaults } from '../../services/execution-defaults';
import { HubToast } from '../../services/hub-toast';

@Component({
  imports: [FormsModule, MatButtonModule, RouterLink],
  template: `
    <section class="page-heading workflow-heading">
      <div>
        <h1>{{ title }}</h1>
        <p>Veja de onde vêm os testes e como o Hub os executa.</p>
      </div>
    </section>
    <div class="settings-layout">
      <section class="panel settings-panel" aria-labelledby="project-settings-title">
        <div class="settings-header">
          <span class="feature-icon" aria-hidden="true"><span class="nav-icon folder-icon"></span></span>
          <h2 id="project-settings-title">Catálogo de testes</h2>
        </div>
        <dl class="settings-list">
          <div><dt>Repositório</dt><dd>evologCypress</dd></div>
          <div><dt>Pasta de testes</dt><dd>cypress/e2e</dd></div>
        </dl>
        <a mat-stroked-button routerLink="/integracoes">Ver Integrações</a>
      </section>
      <section class="panel settings-panel" aria-labelledby="run-settings-title">
        <div class="settings-header">
          <span class="feature-icon" aria-hidden="true"><span class="nav-icon play-icon"></span></span>
          <h2 id="run-settings-title">Execução automatizada</h2>
        </div>
        <div class="run-settings">
          <ol class="execution-flow" aria-label="Fluxo de execução no modo remoto">
            <li>
              <strong>API</strong>
              <p>Recebe o disparo sob demanda e coloca a execução na fila.</p>
            </li>
            <li>
              <strong>Agente Cypress</strong>
              <p>Busca o trabalho na fila, roda os testes e envia o progresso e o resultado ao Hub.</p>
            </li>
          </ol>
          <form class="execution-defaults" (ngSubmit)="saveDefaults()">
            <div class="form-grid">
              <label class="field">
                <span>Navegador padrão</span>
                <select name="browser" [(ngModel)]="preferences.browser">
                  @for (browser of browsers; track browser) {
                    <option [ngValue]="browser">{{ browserNames[browser] }}</option>
                  }
                </select>
              </label>
              <label class="field">
                <span>Frequência padrão dos agendamentos</span>
                <select name="recurrence" [(ngModel)]="preferences.recurrence"
                  aria-describedby="execution-recurrence-note">
                  @for (recurrence of recurrences; track recurrence) {
                    <option [ngValue]="recurrence">{{ recurrenceNames[recurrence] }}</option>
                  }
                </select>
              </label>
            </div>
            <p class="field-note" id="execution-recurrence-note">Uma vez entra na fila com o executor configurado. Diária e Semanal ficam no planejamento.</p>
            @if (hasChanges) {
              <button mat-flat-button type="submit">Salvar preferências</button>
            }
          </form>
        </div>
        <a mat-stroked-button routerLink="/execucoes">Abrir Execuções</a>
      </section>
    </div>
  `,
  styles: `
    .run-settings { display: grid; gap: 12px; }
    .execution-flow {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
      gap: 8px; margin: 0; padding: 0; list-style: none;
    }
    .execution-flow li {
      min-width: 0; padding: 12px; border: 1px solid var(--line);
      border-radius: var(--control-radius); background: var(--subtle);
    }
    .execution-flow strong { display: block; margin-bottom: 4px; font-size: .875rem; }
    .execution-flow p { color: var(--muted); font-size: .875rem; }
    .execution-defaults { display: grid; gap: 10px; margin-top: 4px; }
    .execution-defaults button { justify-self: start; }
  `,
})
export class OperationsComponent {
  private readonly executionDefaults = inject(ExecutionDefaults);
  private readonly toast = inject(HubToast);
  private savedPreferences = this.executionDefaults.read();
  readonly title = inject(ActivatedRoute).snapshot.data['title'] as string;
  readonly browsers = scheduleBrowsers;
  readonly browserNames = scheduleBrowserNames;
  readonly recurrences = scheduleRecurrences;
  readonly recurrenceNames = scheduleRecurrenceNames;
  readonly preferences = { ...this.savedPreferences };

  get hasChanges(): boolean {
    return this.preferences.browser !== this.savedPreferences.browser
      || this.preferences.recurrence !== this.savedPreferences.recurrence;
  }

  saveDefaults(): void {
    if (!this.hasChanges) return;
    const saved = this.executionDefaults.save(this.preferences);
    if (saved) this.savedPreferences = { ...this.preferences };
    const message = saved ? 'Preferências salvas' : 'Não foi possível salvar as preferências.';
    this.toast.show(saved ? 'success' : 'error', message);
  }
}
