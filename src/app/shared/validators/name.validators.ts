import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Length of a text that is saved without the spaces around it. */
export function trimmedLength(min: number, max: number): ValidatorFn {
  return (control: AbstractControl<string | null>): ValidationErrors | null => {
    const { length } = (control.value ?? '').trim();
    if (length === 0) return { required: true };
    if (length < min) return { minlength: true };
    if (length > max) return { maxlength: true };
    return null;
  };
}
