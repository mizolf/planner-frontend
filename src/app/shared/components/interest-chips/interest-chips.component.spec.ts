import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { Interest } from '../../../core/models/trip.model';
import { InterestChipsComponent } from './interest-chips.component';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, InterestChipsComponent],
  template: `
    <form [formGroup]="form">
      <app-interest-chips label="LABEL" controlName="interests" />
    </form>
  `,
})
class HostComponent {
  readonly form = new FormGroup({
    interests: new FormControl<Interest[]>(['FOOD'], { nonNullable: true }),
  });
}

describe('InterestChipsComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HostComponent, TranslateModule.forRoot()] });
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.nativeElement;
    fixture.detectChanges();
  });

  const buttons = () => Array.from(host.querySelectorAll('button'));
  const button = (interest: Interest) =>
    buttons().find((b) => b.textContent!.includes(`TRIPS.INTERESTS.${interest}`))!;
  const pressed = () =>
    buttons().filter((b) => b.getAttribute('aria-pressed') === 'true');

  it('marks only the chosen interests as pressed', () => {
    expect(buttons().length).toBe(8);
    expect(pressed()).toEqual([button('FOOD')]);
    expect(button('NATURE').getAttribute('aria-pressed')).toBe('false');
  });

  it('changes the value on a click', () => {
    button('NATURE').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.form.value.interests).toEqual(['FOOD', 'NATURE']);
    expect(pressed()).toEqual([button('FOOD'), button('NATURE')]);

    button('FOOD').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.form.value.interests).toEqual(['NATURE']);
    expect(pressed()).toEqual([button('NATURE')]);
  });

  it('is a group with a name, and its icons stay silent', () => {
    const group = host.querySelector('[role="group"]')!;
    const label = document.getElementById(group.getAttribute('aria-labelledby')!);
    expect(label?.textContent?.trim()).toBe('LABEL');

    const icons = Array.from(host.querySelectorAll('.material-symbols-outlined'));
    expect(icons.length).toBeGreaterThanOrEqual(8);
    for (const icon of icons) expect(icon.getAttribute('aria-hidden')).toBe('true');
  });
});
