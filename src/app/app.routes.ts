import { Routes } from '@angular/router';
import { AdminLayoutComponent } from './layouts/admin/admin-layout.component';
import { requireHubSession } from './services/hub-auth';

const projectPage = () => import('./modules/projects/projects.component').then(module => module.ProjectsComponent);
const workspacePage = () => import('./modules/workspace/workspace.component').then(module => module.WorkspaceComponent);

const workspaceRoutes: Routes = [
  { path: '', title: 'Dashboard | Cypress Hub', loadComponent: () => import('./modules/dashboard/dashboard.component').then(module => module.DashboardComponent) },
  { path: 'projetos', title: 'Projeto | Cypress Hub', loadComponent: projectPage },
  { path: 'integracoes', title: 'Integrações | Cypress Hub', data: { integrations: true }, loadComponent: projectPage },
  { path: 'agenda', redirectTo: 'agendamentos', pathMatch: 'full' },
  { path: 'testes', title: 'Casos de teste | Cypress Hub', loadComponent: () => import('./modules/test-cases/test-cases.component').then(module => module.TestCasesComponent) },
  { path: 'agendamentos', title: 'Agendamentos | Cypress Hub', data: { section: 'agenda', title: 'Agendamentos' }, loadComponent: workspacePage },
  { path: 'execucoes', title: 'Execuções | Cypress Hub', data: { section: 'execucoes', title: 'Execuções' }, loadComponent: workspacePage },
  { path: 'telas', title: 'Telas | Cypress Hub', data: { section: 'telas', title: 'Telas' }, loadComponent: workspacePage },
  {
    path: 'configuracoes',
    title: 'Configurações | Cypress Hub',
    data: { title: 'Configurações' },
    loadComponent: () => import('./modules/settings/operations.component').then(module => module.OperationsComponent),
  },
  { path: 'relatorios', title: 'Relatórios | Cypress Hub', loadComponent: () => import('./modules/reports/reports.component').then(module => module.ReportsComponent) },
];

export const routes: Routes = [
  { path: 'login', title: 'Login | Cypress Hub', loadComponent: () => import('./account/login/login.component').then(module => module.LoginComponent) },
  { path: '', component: AdminLayoutComponent, canActivateChild: [requireHubSession], children: workspaceRoutes },
  { path: '**', redirectTo: '' },
];
