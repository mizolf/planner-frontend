import { Component, DestroyRef, ElementRef, NgZone, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { InviteService } from '../../../core/services/invite.service';
import { LanguageService } from '../../../core/services/language.service';
import { NotificationsService } from '../../../core/services/notifications.service';
import { AuthService } from '../../../auth/services/auth.service';
import { NotificationsWindowComponent } from '../../../features/notifications/notifications-window.component';
import { NavLinksComponent } from './nav-links.component';
import { isAccountPage, navSection } from './nav-section';
import { ProfileMenuComponent } from './profile-menu.component';

/** Up to this many pixels the page counts as not scrolled. */
const TOP = 4;

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    TranslateModule,
    NavLinksComponent,
    NotificationsWindowComponent,
    ProfileMenuComponent,
  ],
  templateUrl: './navbar.component.html',
})
export class NavbarComponent {
  private authService = inject(AuthService);
  private inviteService = inject(InviteService);
  private languageService = inject(LanguageService);
  private router = inject(Router);

  pendingCount = this.inviteService.pendingCount;
  hasNewActivity = inject(NotificationsService).hasNewActivity;
  currentLang = this.languageService.currentLang;
  mobileOpen = signal(false);
  notificationsOpen = signal(false);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  readonly section = computed(() => navSection(this.url()));
  readonly accountPage = computed(() => isAccountPage(this.url()));

  /** Content is under the bar, so the bar needs a background. */
  readonly scrolled = signal(window.scrollY > TOP);

  private readonly bell = viewChild.required<ElementRef<HTMLElement>>('bell');
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  constructor() {
    // Outside of the zone: the page needs an update only when the limit is crossed
    const zone = inject(NgZone);
    const onScroll = () => {
      const scrolled = window.scrollY > TOP;
      if (scrolled !== this.scrolled()) zone.run(() => this.scrolled.set(scrolled));
    };
    zone.runOutsideAngular(() => window.addEventListener('scroll', onScroll, { passive: true }));
    inject(DestroyRef).onDestroy(() => window.removeEventListener('scroll', onScroll));
  }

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
    this.authService.logout().subscribe({
      error: () => this.authService.forceLogout(),
    });
  }
}
