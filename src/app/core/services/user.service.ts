import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subscription, defer, finalize, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  User,
  ChangePasswordRequest,
  UpdateNameRequest,
  UpdatePreferencesRequest,
} from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class UserService {
  private http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/users`;

  private readonly _currentUser = signal<User | null>(null);
  private readonly _loading = signal(true);
  private readonly _error = signal<string | null>(null);

  private readonly _saving = signal(false);

  readonly currentUser = this._currentUser.asReadonly();
  /**
   * True while the name or the interests are being saved, also after the user has left
   * the page. Each answer replaces the whole user, so two requests at once could bring
   * old data back.
   */
  readonly saving = this._saving.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  getCurrentUser(): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/me`);
  }

  setCurrentUser(user: User): void {
    this._currentUser.set(user);
    this._loading.set(false);
  }

  private loadRequest?: Subscription;

  loadCurrentUser(): void {
    this.loadRequest?.unsubscribe();
    this._loading.set(true);
    this._error.set(null);

    this.loadRequest = this.getCurrentUser().subscribe({
      next: (user) => {
        this._currentUser.set(user);
        this._loading.set(false);
      },
      error: () => {
        this._loading.set(false);
        this._error.set('HOME.ERROR_LOADING_USER');
      },
    });
  }

  changePassword(req: ChangePasswordRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/me/password`, req);
  }

  deleteAccount(password: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/me`, { body: { password } });
  }

  /** Reset the cached user so a later login with another account starts clean. */
  clearCurrentUser(): void {
    this.loadRequest?.unsubscribe();
    this._currentUser.set(null);
    this._loading.set(true);
    this._error.set(null);
  }

  updateName(req: UpdateNameRequest): Observable<User> {
    return this.save(this.http.put<User>(`${this.apiUrl}/me/name`, req));
  }

  updatePreferences(req: UpdatePreferencesRequest): Observable<User> {
    return this.save(this.http.put<User>(`${this.apiUrl}/me/preferences`, req));
  }

  completeOnboarding(): Observable<User> {
    return this.http
      .put<User>(`${this.apiUrl}/me/onboarding-complete`, {})
      .pipe(tap((user) => this.replaceCurrentUser(user)));
  }

  private save(request: Observable<User>): Observable<User> {
    return defer(() => {
      this._saving.set(true);
      return request.pipe(
        tap((user) => this.replaceCurrentUser(user)),
        finalize(() => this._saving.set(false)),
      );
    });
  }

  /** A late answer must not bring back a user who has logged out in the meantime. */
  private replaceCurrentUser(user: User): void {
    if (this._currentUser()?.id === user.id) this._currentUser.set(user);
  }
}
