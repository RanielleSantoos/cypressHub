import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { Workspace } from '../../models/workspace.models';
import { errorMessage, HubApi, SpecCase } from '../../services/hub-api';

interface CaseBlock {
  title: string;
  rows: SpecCase[];
}

function caseBlock(name: string) {
  const match = /^Ordenação(?: crescente e decrescente| das colunas)?\s+[-–]\s+(.+)$/i.exec(name);
  if (!match) return { title: '', name };
  const column = match[1].trim();
  // IDs de grid como "planejamento-resumo" precedem o nome da coluna.
  // Preserve nomes compostos como "Razão Social - Emissor".
  const grid = /^([a-z][a-z0-9_-]*) - (.+)$/.exec(column);
  return grid
    ? { title: 'Ordenação · ' + grid[1], name: grid[2] }
    : { title: 'Ordenação', name: column };
}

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
  readonly groups = computed(() => {
    const suites = new Map<string, Map<string, CaseBlock>>();
    for (const item of this.visibleCases()) {
      const blocks = suites.get(item.suite) ?? new Map<string, CaseBlock>();
      suites.set(item.suite, blocks);
      const { title, name } = caseBlock(item.name);
      const block = blocks.get(title) ?? { title, rows: [] };
      block.rows.push({ ...item, name });
      blocks.set(title, block);
    }
    return Array.from(suites, ([suite, blocks]) => {
      const path = suite.split(' › ');
      const title = path.pop() || 'Sem grupo';
      const sections = Array.from(blocks.values());
      return { suite, title, parent: path.join(' › '), sections,
        count: sections.reduce((total, section) => total + section.rows.length, 0) };
    });
  });
  readonly visibleCases = computed(() => {
    const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const query = normalize(this.search().trim());
    return this.cases.value().filter(item => normalize([item.name, item.suite, item.line].join(' ')).includes(query));
  });
}
