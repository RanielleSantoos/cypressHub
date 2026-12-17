# Cypress Hub · Frontend

Dashboard Angular standalone com Tailwind CSS, Angular Material e HTTP real. As versões fixadas incluem Angular 21.2.26, CLI 21.2.30, Material/CDK 21.2.14, Tailwind CSS 4.3.5, TypeScript 5.9.3 e Vitest 4.1.12. Use Node.js 24 LTS e npm 11. Validação realizada com Node.js 24.22.3 e npm 11.9.0.

## Executar no Windows

Abra esta pasta no VS Code. No Git Bash:

```bash
npm ci
npm start
```

No PowerShell:

```powershell
npm.cmd ci
npm.cmd start
```

Inicie o projeto irmão `cypress-hub-backend` na porta 3000 e abra [Cypress Hub](http://localhost:4200). O **Dashboard** apresenta a saúde da API, os specs e as telas do projeto evologCypress.

No menu lateral, use **Integrações** para sincronizar o projeto Cypress configurado no backend. **Specs**, **Execuções** e **Agendamentos** trabalham sobre o catálogo do evologCypress.

Em **Execuções → Executar agora**, escolha o módulo, as telas e o navegador. Se precisar, configure os destinos dos relatórios. **Enviar para a fila** chama `POST /api/cypress/runs` e a lista atualiza o status automaticamente. O disparo usa o executor local ou remoto configurado no backend. Para programar uma execução futura, use **Agendamentos**.

No desktop, o botão ao lado do logotipo recolhe a barra lateral e mantém os atalhos por ícone. Em telas menores, use **Menu** para abrir a navegação.

Em **Relatórios**, busque PDFs de `cypress/relatorios` pelo nome do arquivo ou da pasta. Use **Visualizar** para abrir a prévia e **Baixar PDF** para baixar o arquivo pela lista ou pela prévia.

Em **Specs**, busque por arquivo, caminho ou tela, filtre por módulo e disponibilidade e alterne entre lista e grade. Clique no arquivo para consultar os casos por nome, grupo ou linha. A leitura é estática e marca títulos dinâmicos que dependem da execução. Em ambiente remoto, atualize o servidor e o agente e sincronize o catálogo para carregar os nomes. Em **Agendamentos**, escolha um módulo e selecione telas entre os menus do módulo para registrar um horário.

Em modo `evolog`, o Hub usa a sessão emitida pela API após o login corporativo. O modo `local` é destinado ao desenvolvimento em loopback.

## Estrutura do frontend

A organização segue as áreas do ETMS 3.0 e usa Angular standalone. As rotas ficam em `src/app/app.routes.ts` e os provedores em `src/app/app.config.ts`.

| Pasta em `src/` | Conteúdo |
| --- | --- |
| `app/account/` | Login e telas de conta |
| `app/layouts/admin/` | Topo, navegação lateral e área de conteúdo |
| `app/modules/` | Dashboard, Integrações, Specs, Relatórios, Configurações e área de automação |
| `app/components/` | Componentes de execução, gráfico de duração e visualizador de PDF |
| `app/models/`, `app/services/` | Tipos de dados e comunicação com a API |
| `app/shared/` | Funções reutilizadas entre módulos |
| `assets/images/`, `assets/styles/` | Identidade do Cypress Hub e cores do tema EVOLOG |

## Configuração e testes

O build de desenvolvimento lê a URL pública de `src/environments/environment.development.ts`. O build padrão acessa `/api` na origem do site.

## Implantação do Cypress Hub como site próprio

Publique o Angular na raiz do site, como no ETMS e no Tracking. O endereço `https://cypresshub.exemplo.interno` é ilustrativo. Substitua-o pelo endereço HTTPS do site nos dois ambientes.

```powershell
npm.cmd run build
```

| Caminho público | Destino |
| --- | --- |
| `/api/*` | Encaminhar ao `cypressHubServer` preservando `/api` e o restante do caminho. Aplicar esta regra antes do fallback do Angular. |
| `/*` | Servir `dist/cypress-hub-frontend/browser`, com fallback para `index.html` nas rotas Angular. |

No `.env` do `cypressHubServer`, configure `FRONTEND_ORIGIN=https://cypresshub.exemplo.interno` e `CYPRESS_EXECUTION_MODE=remote`. Na VM do evologCypress, configure `CYPRESS_HUB_URL=https://cypresshub.exemplo.interno` no `.env.agent`. A VM inicia as conexões e envia resultados e PDFs pela API. O proxy precisa aceitar até 20 MiB por PDF. Consulte `docs/INTEGRACAO-EVOLOG.md` no backend para as demais variáveis e a preparação da VM.

### Banco Oracle do Evolog

Configure o backend com `HUB_DATABASE=oracle`, `HUB_AUTH_MODE=evolog` e `CYPRESS_EXECUTION_MODE=remote`. O servidor usa o validador corporativo para confirmar a identidade e o acesso ao Hub. As sessões, o catálogo, os agendamentos e os resultados das execuções solicitadas pelo Hub ficam no Oracle. O agente da VM se comunica com a API por HTTPS.

Consulte `docs/LOGIN-EVOLOG.md` no repositório `cypressHubServer` para configurar o serviço de autenticação e a conexão Oracle. Aplique os scripts `oracle/001_cypress_hub_session.sql` e `oracle/002_cypress_hub.sql` uma vez no mesmo schema. As credenciais do banco ficam apenas no backend.

## Verificação local

No Git Bash:

```bash
npm run build
npm test
```

No PowerShell:

```powershell
npm.cmd run build
npm.cmd test
```

O build produz `dist/cypress-hub-frontend/browser`. Os testes Angular/Vitest com jsdom simulam respostas HTTP e verificam os indicadores, o fluxo de sincronização e os agendamentos. Para o teste com API e PostgreSQL reais, consulte `docs/INTEGRACAO-EVOLOG.md` no repositório do backend.
