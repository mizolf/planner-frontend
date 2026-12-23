import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { SettingsPageComponent } from './settings-page.component';

describe('SettingsPageComponent', () => {
  it('has the password and the account, but not the interests', () => {
    TestBed.configureTestingModule({
      imports: [SettingsPageComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(SettingsPageComponent);
    const host: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();

    expect(host.querySelector('app-interest-chips')).toBeNull();
    expect(host.querySelectorAll('form app-password-field').length).toBe(3);
    expect(host.textContent).toContain('SETTINGS.DELETE_ACCOUNT.BUTTON');
    // The page has nothing of the user to show, so it asks for nothing
    TestBed.inject(HttpTestingController).expectNone(() => true);
    expect(host.querySelectorAll('section').length).toBe(2);
  });
});
