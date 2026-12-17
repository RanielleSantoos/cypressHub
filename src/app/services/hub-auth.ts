import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { catchError, map, of, tap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

type Session = { mode: 'local' | 'evolog'; authenticated: boolean; profile?: { name: string; email?: string } };
const api = environment.apiBaseUrl;

@Injectable({ providedIn: 'root' })
export class HubAuth {
  private readonly http = inject(HttpClient);
  private readonly modeState = signal<Session['mode'] | null>(null);
  readonly mode = this.modeState.asReadonly();
  private readonly profileState = signal<Session['profile']>(undefined);
  readonly profile = this.profileState.asReadonly();

  session() {
    return this.http.get<Session>(api + '/auth/session', { timeout: 8000 }).pipe(
      tap(({ mode, authenticated, profile }) => {
        this.modeState.set(mode);
        this.profileState.set(authenticated ? profile : undefined);
      }),
    );
  }

  login(email: string, password: string) {
    return this.http.post<void>(api + '/auth/login', { email, password }, { timeout: 12000 });
  }

  logout() {
    return this.http.post<void>(api + '/auth/logout', {}, { timeout: 8000 });
  }
}

export const requireHubSession: CanActivateChildFn = () => {
  const router = inject(Router);
  const login = router.createUrlTree(['/login']);
  return inject(HubAuth).session().pipe(
    map(session => session.mode === 'local' || session.authenticated || login),
    catchError(() => of(login)),
  );
};

export const hubSessionInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(api + '/')) return next(request);

  const router = inject(Router);
  return next(request.clone({ withCredentials: true })).pipe(catchError((error: unknown) => {
    if (error instanceof HttpErrorResponse && error.status === 401 && !request.url.startsWith(api + '/auth/')) {
      void router.navigate(['/login']);
    }
    return throwError(() => error);
  }));
};
