import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  imports: [MatButtonModule, RouterLink],
  template: `
    <section class="page-heading workflow-heading">
      <div>
        <h1>{{ title }}</h1>
        <p>Consulte as informações do ambiente {{ projectName }}.</p>
      </div>
    </section>
    <div class="settings-layout">
      <section class="panel settings-panel" aria-labelledby="project-settings-title">
        <div class="settings-header">
          <span class="feature-icon" aria-hidden="true"><span class="nav-icon folder-icon"></span></span>
          <h2 id="project-settings-title">Projeto e catálogo</h2>
        </div>
        <dl class="settings-list">
          <div><dt>Projeto ativo</dt><dd>{{ projectName }}</dd></div>
          <div><dt>Origem do catálogo</dt><dd>Projeto Cypress configurado no backend</dd></div>
        </dl>
        <a mat-stroked-button routerLink="/integracoes">Ver Integrações</a>
      </section>
      <section class="panel settings-panel" aria-labelledby="run-settings-title">
        <div class="settings-header">
          <span class="feature-icon" aria-hidden="true"><span class="nav-icon play-icon"></span></span>
          <h2 id="run-settings-title">Execução automatizada</h2>
        </div>
        <dl class="settings-list">
          <div><dt>Executor</dt><dd>Cypress</dd></div>
          <div><dt>Disparo sob demanda</dt><dd>API do Hub</dd></div>
          <div><dt>Agendamento com execução</dt><dd>Uma vez</dd></div>
        </dl>
        <a mat-stroked-button routerLink="/execucoes">Abrir Execuções</a>
      </section>
    </div>
  `,
})
export class OperationsComponent {
  readonly title = inject(ActivatedRoute).snapshot.data['title'] as string;
  readonly projectName = 'evologCypress';
}
