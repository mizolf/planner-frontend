import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { ExploreService } from './explore.service';

describe('ExploreService', () => {
  let service: ExploreService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ExploreService);
    http = TestBed.inject(HttpTestingController);
  });

  const request = (slug: string) =>
    http.expectOne(`${environment.apiUrl}/explore/styles/relax/templates/${slug}`);

  it('forgets a template that is no longer wanted', () => {
    service.loadTemplate('relax', 'bali');
    const bali = request('bali');
    service.loadTemplate('relax', 'como');

    expect(bali.cancelled).toBeTrue();
    request('como').flush({ id: 2, slug: 'como' });
    expect(service.currentTemplate()?.slug).toBe('como');
  });

  it('forgets it also when the next one is already known', () => {
    service.loadTemplate('relax', 'como');
    request('como').flush({ id: 2, slug: 'como' });

    service.loadTemplate('relax', 'bali');
    const bali = request('bali');
    service.loadTemplate('relax', 'como');

    expect(bali.cancelled).toBeTrue();
    expect(service.currentTemplate()?.slug).toBe('como');
    expect(service.currentTemplateLoading()).toBeFalse();
  });

  it('forgets it when the window is closed', () => {
    service.loadTemplate('relax', 'bali');
    const bali = request('bali');
    service.clearCurrentTemplate();

    expect(bali.cancelled).toBeTrue();
    expect(service.currentTemplateLoading()).toBeFalse();
  });
});
