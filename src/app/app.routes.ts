import { Routes } from '@angular/router';
import { AdminLayoutComponent } from './layouts/admin/admin-layout.component';
import { requireHubSession } from './services/hub-auth';

const workspacePage = () => import('./modules/workspace/workspace.component').then(module => module.WorkspaceComponent);

const workspaceRoutes: Routes = [
  { path: '', title: 'Dashboard | Cypress Hub', loadComponent: () => import('./modules/dashboard/dashboard.component').then(module => module.DashboardComponent) },
  { path: 'projetos', redirectTo: 'integracoes', pathMatch: 'full' },
  { path: 'integracoes', title: 'Integrações | Cypress Hub', loadComponent: () => import('./modules/integrations/integrations.component').then(module => module.IntegrationsComponent) },
  { path: 'agenda', redirectTo: 'agendamentos', pathMatch: 'full' },
  { path: 'testes', redirectTo: 'specs', pathMatch: 'full' },
  { path: 'agendamentos', title: 'Agendamentos | Cypress Hub', data: { section: 'agenda', title: 'Agendamentos' }, loadComponent: workspacePage },
  { path: 'execucoes', title: 'Execuções | Cypress Hub', data: { section: 'execucoes', title: 'Execuções' }, loadComponent: workspacePage },
  { path: 'telas', redirectTo: 'specs', pathMatch: 'full' },
  { path: 'specs', title: 'Specs | Cypress Hub', data: { section: 'specs', title: 'Specs' }, loadComponent: workspacePage },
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
