import { inject, Pipe, PipeTransform } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

const rulesCache = new Map<string, Intl.PluralRules>();

/**
 * Words that change with the number: `{{ 2 | plural:'EXPLORE.COUNT.DAYS' }}` → "2 dana".
 * The key needs the forms ONE, FEW and OTHER. English never uses FEW.
 */
@Pipe({
  name: 'plural',
  standalone: true,
  pure: false,
})
export class PluralPipe implements PipeTransform {
  private translate = inject(TranslateService);

  transform(count: number, key: string): string {
    const locale = this.translate.getCurrentLang() || this.translate.getFallbackLang() || 'en';
    let rules = rulesCache.get(locale);
    if (!rules) {
      rules = new Intl.PluralRules(locale);
      rulesCache.set(locale, rules);
    }
    return this.translate.instant(`${key}.${rules.select(count).toUpperCase()}`, { count });
  }
}
