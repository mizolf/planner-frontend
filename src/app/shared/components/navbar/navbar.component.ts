import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { UserService } from '../../../core/services/user.service';
import { InviteService } from '../../../core/services/invite.service';
import { LanguageService } from '../../../core/services/language.service';
import { NotificationsService } from '../../../core/services/notifications.service';
import { AuthService } from '../../../auth/services/auth.service';
import { NotificationsWindowComponent } from '../../../features/notifications/notifications-window.component';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TranslateModule, NotificationsWindowComponent],
  templateUrl: './navbar.component.html',
})
export class NavbarComponent {
  private authService = inject(AuthService);
  private userService = inject(UserService);
  private inviteService = inject(InviteService);
  private languageService = inject(LanguageService);

  user = this.userService.currentUser;
  pendingCount = this.inviteService.pendingCount;
  hasNewActivity = inject(NotificationsService).hasNewActivity;
  currentLang = this.languageService.currentLang;
  profileOpen = signal(false);
  mobileOpen = signal(false);
  notificationsOpen = signal(false);

  private readonly bell = viewChild.required<ElementRef<HTMLElement>>('bell');
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  toggleNotifications(): void {
    if (this.notificationsOpen()) {
      this.closeNotifications();
    } else {
      this.notificationsOpen.set(true);
    }
  }

  closeNotifications(): void {
    // The focus is on the page itself when the focused button has disappeared
    const active = document.activeElement;
    const hadFocus = active === document.body || this.host.contains(active);
    this.notificationsOpen.set(false);
    if (hadFocus) this.bell().nativeElement.focus();
  }

  toggleProfile(): void {
    this.profileOpen.update((v) => !v);
  }

  closeProfile(): void {
    this.profileOpen.set(false);
  }

  setLang(lang: string): void {
    this.languageService.use(lang);
  }

  toggleMobile(): void {
    this.mobileOpen.update((v) => !v);
  }

  closeMobile(): void {
    this.mobileOpen.set(false);
  }

  onLogout(): void {
    this.closeProfile();
    this.authService.logout().subscribe({
      error: () => this.authService.forceLogout(),
    });
  }

  getInitials(): string {
    const name = this.user()?.fullName;
    if (!name) return '?';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }
}
