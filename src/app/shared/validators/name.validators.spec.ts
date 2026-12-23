import { FormControl } from '@angular/forms';
import { trimmedLength } from './name.validators';

describe('trimmedLength', () => {
  const errorsOf = (value: string | null) =>
    Object.keys(trimmedLength(2, 100)(new FormControl(value)) ?? {});

  it('requires more than spaces', () => {
    for (const value of [null, '', '   ']) expect(errorsOf(value)).toEqual(['required']);
  });

  it('does not count the spaces around the text', () => {
    expect(errorsOf(' A ')).toEqual(['minlength']);
    expect(errorsOf(' Ana ')).toEqual([]);
    expect(errorsOf(` ${'a'.repeat(100)} `)).toEqual([]);
  });

  it('has an upper limit', () => {
    expect(errorsOf('a'.repeat(101))).toEqual(['maxlength']);
  });
});
