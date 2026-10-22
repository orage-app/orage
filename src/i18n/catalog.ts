import type { en } from './en';

// A message: plain text with {blanks}, or a plural pair picked by its {count}.
export interface Plural {
  one: string;
  other: string;
}
export type Message = string | Plural;
export type Values = Record<string, string | number>;

export type MessageKey = keyof typeof en;

// Every language has every key of the English catalog, plural where English is plural, so a
// missing or misshapen French line fails the type check.
export type Catalog = { readonly [K in MessageKey]: (typeof en)[K] extends Plural ? Plural : string };
