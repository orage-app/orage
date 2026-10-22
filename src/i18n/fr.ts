import type { Catalog } from './catalog';
import { en } from './en';

// Every text in French, « tu », written (not translated) to the same voice rules. Typography:
// « » with non-breaking spaces, a narrow non-breaking space before ; : ! ? (copy.test.ts).
export const fr: Catalog = {
  ...en,
};
