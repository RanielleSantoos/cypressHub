import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { CypressCatalog, errorMessage, HubApi } from '../../services/hub-api';

@Component({
  imports: [MatButtonModule, RouterLink],
  template: `
    <section class="page-heading workflow-heading">
      <div>
        <h1>Integrações</h1>
        <p>Sincronize os testes do evologCypress com o catálogo do Hub.</p>
      </div>
    </section>

    @if (loading()) {
      <p class="panel empty-state" role="status">Carregando o catálogo…</p>
    }
    @if (error()) {
      <p class="notice error-notice" role="alert">{{ error() }}</p>
      @if (!catalog()) { <button mat-stroked-button type="button" (click)="refresh()">Tentar novamente</button> }
    }
    @if (catalog(); as data) {
      <div class="integration-layout">
        <section class="panel integration-source" aria-labelledby="cypress-source-title">
          <div class="integration-header">
            <span class="feature-icon" aria-hidden="true"><span class="nav-icon connection-icon"></span></span>
            <div>
              <h2 id="cypress-source-title">Repositório Cypress</h2>
              <p class="muted">{{ data.project.name }}</p>
            </div>
            <span class="state-tag" [class.tag-success]="data.configured">{{ data.configured ? 'Integração configurada' : 'Configuração pendente' }}</span>
          </div>
          @if (data.configured) {
            <p class="integration-description">Importe os specs de <code>cypress/e2e</code> e organize as telas pelas pastas do repositório.</p>
          } @else {
            <p class="integration-description">Verifique a configuração do executor no servidor e o caminho <code>CYPRESS_PROJECT_DIR</code> na máquina do Cypress.</p>
          }
          <div class="actions">
            <button mat-flat-button type="button" (click)="sync()" [disabled]="!data.configured || syncing()">
              {{ syncing() ? 'Sincronizando…' : 'Sincronizar catálogo' }}
            </button>
          </div>
        </section>
        <section class="panel integration-catalog" aria-labelledby="integration-catalog-title">
          <h2 id="integration-catalog-title">Catálogo importado</h2>
          <dl class="catalog-metrics">
            <div><dt>Specs disponíveis</dt><dd>{{ data.specs }}</dd></div>
            <div><dt>Telas catalogadas</dt><dd>{{ data.screens }}</dd></div>
          </dl>
          <a mat-stroked-button routerLink="/specs">Ver specs e casos de teste</a>
        </section>
      </div>
      @if (synced()) {
        <p class="notice success-notice sync-result" role="status">Catálogo atualizado com {{ data.specs }} specs disponíveis.</p>
      }
    }
  `,
})
export class IntegrationsComponent {
  private readonly api = inject(HubApi);
  private readonly destroyRef = inject(DestroyRef);
  readonly catalog = signal<CypressCatalog | null>(null);
  readonly loading = signal(true);
  readonly syncing = signal(false);
  readonly synced = signal(false);
  readonly error = signal('');

  constructor() {
    this.refresh();
  }

  refresh(): void {
    this.error.set('');
    this.loading.set(true);
    this.api.cypressCatalog().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: (catalog) => this.catalog.set(catalog),
      error: (error: unknown) => this.error.set(errorMessage(error, 'Falha ao consultar o catálogo.')),
    });
  }

  sync(): void {
    if (this.syncing()) return;
    this.error.set('');
    this.synced.set(false);
    this.syncing.set(true);
    this.api.syncCatalog().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.syncing.set(false)),
    ).subscribe({
      next: (catalog) => {
        this.catalog.set(catalog);
        this.synced.set(true);
      },
      error: (error: unknown) => this.error.set(errorMessage(error, 'Falha ao sincronizar o catálogo.')),
    });
  }
}
