import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { hubSessionInterceptor } from './services/hub-auth';

export const appConfig: ApplicationConfig = {
  providers: [provideHttpClient(withInterceptors([hubSessionInterceptor])), provideRouter(routes)],
};
