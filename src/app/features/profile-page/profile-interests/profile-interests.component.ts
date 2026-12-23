import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { INTERESTS, INTEREST_ICONS, Interest } from '../../../core/models/trip.model';
import { UserService } from '../../../core/services/user.service';
import { InterestChipsComponent } from '../../../shared/components/interest-chips/interest-chips.component';
import { ToastService } from '../../../shared/services/toast.service';

/** The chosen interests, or a form that changes them. */
@Component({
  selector: 'app-profile-interests',
  standalone: true,
  imports: [ReactiveFormsModule, TranslateModule, InterestChipsComponent],
  templateUrl: './profile-interests.component.html',
})
export class ProfileInterestsComponent {
  private readonly userService = inject(UserService);
  private readonly toastService = inject(ToastService);
  private readonly injector = inject(Injector);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  private readonly chips = viewChild('chips', { read: ElementRef<HTMLElement> });
  private readonly editButton = viewChild<ElementRef<HTMLElement>>('editButton');

  readonly icons = INTEREST_ICONS;
  readonly editing = signal(false);
  /** This part is being saved. */
  readonly saving = signal(false);
  /** Any part of the profile is being saved. */
  readonly busy = this.userService.saving;
  readonly failed = signal(false);

  private readonly saved = computed(
    () => this.userService.currentUser()?.preferredInterests ?? [],
  );
  /** The server returns them in any order. */
  readonly interests = computed(() => INTERESTS.filter((i) => this.saved().includes(i)));

  readonly form = new FormGroup({
    interests: new FormControl<Interest[]>([], { nonNullable: true }),
  });

  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
  }

  edit(): void {
    this.form.setValue({ interests: this.interests() });
    this.failed.set(false);
    this.editing.set(true);
    afterNextRender(
      () => this.chips()?.nativeElement.querySelector('button')?.focus({ preventScroll: true }),
      { injector: this.injector },
    );
  }

  cancel(): void {
    if (!this.saving()) this.close();
  }

  save(): void {
    if (this.busy()) return;
    this.failed.set(false);
    this.saving.set(true);
    // Not cancelled when the user leaves the page: the server may have saved it already
    this.userService.updatePreferences(this.form.getRawValue()).subscribe({
      next: () => {
        this.toastService.show({ message: 'PROFILE.INTERESTS.SUCCESS', type: 'success' });
        if (this.destroyed) return;
        this.saving.set(false);
        this.close();
      },
      error: () => {
        if (this.destroyed) {
          this.toastService.show({ message: 'PROFILE.INTERESTS.ERROR', type: 'error' });
          return;
        }
        this.saving.set(false);
        this.failed.set(true);
      },
    });
  }

  private close(): void {
    // The user may have moved on while it was saving. A disabled button has no focus.
    const active = document.activeElement;
    const hadFocus = !active || active === document.body || this.host.contains(active);
    this.editing.set(false);
    if (!hadFocus) return;
    // The button that had the focus is gone, and the one to edit is yet to appear
    afterNextRender(() => this.editButton()?.nativeElement.focus(), { injector: this.injector });
  }
}
