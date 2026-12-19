import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { TripDayResponse } from '../../../core/models/trip.model';
import { TripDayPickerComponent } from './trip-day-picker.component';

const days = (count: number): TripDayResponse[] =>
  Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    dayNumber: i + 1,
    date: new Date(Date.UTC(2027, 1, 11 + i)).toISOString().slice(0, 10),
    title: null,
    notes: null,
    activities: [],
  }));

describe('TripDayPickerComponent', () => {
  let fixture: ComponentFixture<TripDayPickerComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TripDayPickerComponent, TranslateModule.forRoot()],
    });
    fixture = TestBed.createComponent(TripDayPickerComponent);
    host = fixture.nativeElement;
    host.style.cssText = 'display:block;width:380px';
  });

  const render = (count: number, selectedDayId: number) => {
    fixture.componentRef.setInput('days', days(count));
    fixture.componentRef.setInput('selectedDayId', selectedDayId);
    fixture.detectChanges();
  };
  const dayButtons = () => Array.from(host.querySelectorAll<HTMLButtonElement>('[aria-pressed]'));

  it('emits the day that was clicked', () => {
    render(3, 1);
    const selected = jasmine.createSpy('selected');
    fixture.componentInstance.selectDay.subscribe(selected);

    dayButtons()[2].click();

    expect(selected).toHaveBeenCalledOnceWith(3);
  });

  for (const count of [3, 8, 22]) {
    it(`puts the highlight exactly behind the selected day of ${count}`, () => {
      render(count, count);

      const day = dayButtons()[count - 1].getBoundingClientRect();
      const highlight = host.querySelector('[aria-hidden="true"]')!.getBoundingClientRect();

      expect(highlight.left).toBeCloseTo(day.left, 0);
      expect(highlight.width).toBeCloseTo(day.width, 0);
    });
  }

  it('offers adding a day only to people who may edit', () => {
    render(3, 1);
    expect(host.querySelectorAll('button').length).toBe(3);

    fixture.componentRef.setInput('canAddDay', true);
    fixture.detectChanges();
    expect(host.querySelectorAll('button').length).toBe(4);
  });
});
