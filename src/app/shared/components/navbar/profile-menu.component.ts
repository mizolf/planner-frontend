import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationSkipped, NavigationStart, Router, RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { AuthService } from '../../../auth/services/auth.service';
import { LanguageService } from '../../../core/services/language.service';
import { UserService } from '../../../core/services/user.service';

/**
 * The avatar and the menu under it. The menu is a plain list of links and buttons and
 * not a `role="menu"`, which would promise arrow keys.
 */
@Component({
  selector: 'app-profile-menu',
  standalone: true,
  imports: [RouterLink, TranslateModule],
  templateUrl: './profile-menu.component.html',
  host: {
    class: 'relative block',
    '(focusout)': 'onFocusOut($event)',
    // On the document: in Safari a click on the avatar does not move the focus into it
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class ProfileMenuComponent {
  /** The page belongs to this menu, so the avatar shows where the user is. */
  readonly accountPage = input(false);
  readonly opened = output<void>();

  private readonly authService = inject(AuthService);
  private readonly languageService = inject(LanguageService);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly avatar = viewChild.required<ElementRef<HTMLElement>>('avatar');

  readonly user = inject(UserService).currentUser;
  readonly currentLang = this.languageService.currentLang;
  readonly open = signal(false);
  readonly languages = ['hr', 'en'];

  readonly initials = computed(() => {
    const name = this.user()?.fullName;
    if (!name) return '?';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  });

  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        // Skipped: a link to the page that is already open
        if (event instanceof NavigationStart || event instanceof NavigationSkipped) this.close();
      });
  }

  toggle(): void {
    this.open.update((open) => !open);
    if (this.open()) this.opened.emit();
  }

  close(): void {
    this.open.set(false);
  }

  onEscape(): void {
    if (!this.open()) return;
    this.close();
    this.avatar().nativeElement.focus();
  }

  onFocusOut(event: FocusEvent): void {
    // Without a target the focus went nowhere, as after a click on a button in Safari
    const target = event.relatedTarget as Node | null;
    if (target && !this.host.contains(target)) this.close();
  }

  setLang(lang: string): void {
    this.languageService.use(lang);
  }

  onLogout(): void {
    this.close();
    this.authService.logout().subscribe({
      error: () => this.authService.forceLogout(),
    });
  }
}
