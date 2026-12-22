import { TestBed } from '@angular/core/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { PluralPipe } from './plural.pipe';

describe('PluralPipe', () => {
  let pipe: PluralPipe;
  let translate: TranslateService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()] });
    translate = TestBed.inject(TranslateService);
    const forms = { DAYS: { ONE: '{{count}} one', FEW: '{{count}} few', OTHER: '{{count}} other' } };
    translate.setTranslation('hr', forms);
    translate.setTranslation('en', forms);
    pipe = TestBed.runInInjectionContext(() => new PluralPipe());
  });

  const words = (...counts: number[]) => counts.map((count) => pipe.transform(count, 'DAYS'));

  it('knows the three Croatian forms', () => {
    translate.use('hr');
    expect(words(1, 21, 2, 5, 11)).toEqual(['1 one', '21 one', '2 few', '5 other', '11 other']);
  });

  it('knows the two English forms', () => {
    translate.use('en');
    expect(words(1, 2, 21)).toEqual(['1 one', '2 other', '21 other']);
  });
});
