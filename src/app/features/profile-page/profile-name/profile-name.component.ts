import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { UserService } from '../../../core/services/user.service';
import { ToastService } from '../../../shared/services/toast.service';
import { trimmedLength } from '../../../shared/validators/name.validators';

/** The name with the email under it, or a form that changes the name. */
@Component({
  selector: 'app-profile-name',
  standalone: true,
  imports: [ReactiveFormsModule, TranslateModule],
  templateUrl: './profile-name.component.html',
})
export class ProfileNameComponent {
  private readonly userService = inject(UserService);
  private readonly toastService = inject(ToastService);
  private readonly injector = inject(Injector);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  private readonly editButton = viewChild<ElementRef<HTMLElement>>('editButton');

  readonly user = this.userService.currentUser;
  readonly editing = signal(false);
  /** This part is being saved. */
  readonly saving = signal(false);
  /** Any part of the profile is being saved. */
  readonly busy = this.userService.saving;
  readonly failed = signal(false);
  /** Errors of the field appear only after the first try. */
  readonly submitted = signal(false);

  readonly form = new FormGroup({
    fullName: new FormControl('', { nonNullable: true, validators: trimmedLength(2, 100) }),
  });

  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
  }

  /** Translation key of the error under the field. */
  get fieldError(): string | null {
    const { errors } = this.form.controls.fullName;
    if (!this.submitted() || !errors) return null;
    if (errors['required']) return 'PROFILE.NAME.REQUIRED';
    return errors['minlength'] ? 'PROFILE.NAME.TOO_SHORT' : 'PROFILE.NAME.TOO_LONG';
  }

  edit(): void {
    this.form.setValue({ fullName: this.user()?.fullName ?? '' });
    this.submitted.set(false);
    this.failed.set(false);
    this.editing.set(true);
    afterNextRender(
      () => {
        this.field()?.nativeElement.focus();
        this.field()?.nativeElement.select();
      },
      { injector: this.injector },
    );
  }

  cancel(): void {
    if (!this.saving()) this.close();
  }

  save(): void {
    if (this.busy()) return;
    this.submitted.set(true);
    if (this.form.invalid) {
      this.field()?.nativeElement.focus();
      return;
    }

    this.failed.set(false);
    this.saving.set(true);
    // Not cancelled when the user leaves the page: the server may have saved it already
    this.userService.updateName({ fullName: this.form.getRawValue().fullName.trim() }).subscribe({
      next: () => {
        this.toastService.show({ message: 'PROFILE.NAME.SUCCESS', type: 'success' });
        if (this.destroyed) return;
        this.saving.set(false);
        this.close();
      },
      error: () => {
        if (this.destroyed) {
          this.toastService.show({ message: 'PROFILE.NAME.ERROR', type: 'error' });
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
