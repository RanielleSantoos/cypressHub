import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { Workspace } from '../../models/workspace.models';
import { errorMessage, HubApi } from '../../services/hub-api';

@Component({
  selector: 'hub-test-cases',
  imports: [FormsModule, MatButtonModule, RouterLink],
  templateUrl: './test-cases.component.html',
})
export class TestCasesComponent {
  private readonly api = inject(HubApi);
  readonly workspace = input.required<Workspace>();
  readonly selection = input.required<{ spec: string | null; tela: string | null }>();
  readonly screenId = computed(() => {
    const { spec, tela } = this.selection();
    return spec ? this.workspace().tests.find(test => test.id === spec)?.screenId : tela;
  });
  readonly files = computed(() => this.workspace().tests.filter(test =>
    this.screenId() ? test.screenId === this.screenId() : test.id === this.selection().spec));
  readonly selected = computed(() => {
    const files = this.files();
    const id = this.selection().spec;
    return id ? files.find(file => file.id === id) : files.find(file => file.specAvailable && file.specPath) ?? files[0];
  });
  readonly screen = computed(() => this.workspace().screens.find(item => item.id === this.screenId()));
  readonly search = linkedSignal({ source: this.selected, computation: (): string => '' });
  readonly cases = rxResource({
    params: () => {
      const file = this.selected();
      return file?.specAvailable && file.specPath ? file.specPath : undefined;
    },
    stream: ({ params }) => this.api.specCases(params),
    defaultValue: [],
  });
  readonly failure = computed(() => errorMessage(this.cases.error(), 'Não foi possível consultar os casos da spec.'));
  readonly visibleCases = computed(() => {
    const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const query = normalize(this.search().trim());
    return this.cases.value().filter(item => normalize([item.name, item.suite, item.line].join(' ')).includes(query));
  });
}
