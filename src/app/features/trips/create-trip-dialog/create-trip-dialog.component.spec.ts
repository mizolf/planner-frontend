import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { CreateTripDialogComponent } from './create-trip-dialog.component';

describe('CreateTripDialogComponent', () => {
  it('fills in the start date only when it gets one', () => {
    TestBed.configureTestingModule({
      imports: [CreateTripDialogComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const dialog = TestBed.createComponent(CreateTripDialogComponent).componentInstance;
    const dates = () => [dialog.form.value.startDate, dialog.form.value.endDate];

    dialog.open('2027-01-15');
    expect(dates()).toEqual(['2027-01-15', '']);

    dialog.close();
    dialog.open();
    expect(dates()).toEqual(['', '']);
    dialog.close();
  });
});
