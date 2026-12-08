import fs from 'fs';
import path from 'path';
import ts from 'typescript';
import app from '../../../app.json';
import sourceEn from '../phaseContent.source.json';
import sourceFr from '../phaseContent.fr.json';
import { CLINICAL_WORDS, CLINICAL_WORDS_FR } from '../../domain/clinicalWords';
import { en } from '../../i18n/en';
import { fr } from '../../i18n/fr';
import type { Message } from '../../i18n/catalog';

// The voice and typography rules (docs/COPY_REVIEW.md), checked over every text the app can show:
// the catalogs of each language (src/i18n) and the season copy. The code itself holds no copy.

interface Copy {
  where: string;
  text: string;
}

// The clinical season names, kept as the small label beside the season (user, 2026-10-12).
const CLINICAL_LABEL_KEYS = /^phase\.label\./;

function catalogCopy(catalog: Record<string, Message>, name: string): Copy[] {
  return Object.entries(catalog)
    .filter(([key]) => !CLINICAL_LABEL_KEYS.test(key))
    .flatMap(([key, message]) =>
      typeof message === 'string'
        ? [{ where: `${name}:${key}`, text: message }]
        : Object.entries(message).map(([form, text]) => ({ where: `${name}:${key}.${form}`, text }))
    );
}

// Every text in the season copy, clinical names aside.
function phaseCopy(value: unknown, where: string): Copy[] {
  if (typeof value === 'string') return /[A-Za-z]/.test(value) ? [{ where, text: value }] : [];
  if (Array.isArray(value)) return value.flatMap((item, i) => phaseCopy(item, `${where}[${i}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value)
      .filter(([key]) => !['clinicalName', 'id', 'season', 'kind'].includes(key))
      .flatMap(([key, item]) => phaseCopy(item, `${where}.${key}`));
  }
  return [];
}

const EN_COPY = [...catalogCopy(en, 'en'), ...phaseCopy(sourceEn, 'phaseContent.source.json')];
const FR_COPY = [...catalogCopy(fr, 'fr'), ...phaseCopy(sourceFr, 'phaseContent.fr.json')];

// The one line that says plainly what the storm is, in onboarding (testers T11, T12; user,
// 2026-12-07): it may use that one word, and only it. Everything else in the line is still checked.
const STORM_LINE = { en: { where: 'en:onboarding.start.storm', word: /\bperiod\b/ }, fr: { where: 'fr:onboarding.start.storm', word: /(?<!\p{L})règles(?!\p{L})/u } };
const withoutStormWord = (copy: Copy[], line: { where: string; word: RegExp }) =>
  copy.map((c) => (c.where === line.where ? { ...c, text: c.text.replace(line.word, '') } : c));

const offenders = (copy: Copy[], rule: RegExp) => copy.filter((c) => rule.test(c.text)).map((c) => `${c.where}: ${c.text}`);

describe('copy in both languages', () => {
  it('is found (the scan reads the catalogs and the season copy)', () => {
    expect(EN_COPY.some((c) => c.text === 'Your rhythm')).toBe(true);
    expect(FR_COPY.some((c) => c.where === 'fr:settings.yourRhythm')).toBe(true);
    expect(EN_COPY.some((c) => c.where.startsWith('phaseContent.source.json.phases[0]'))).toBe(true);
    expect(FR_COPY.some((c) => c.where.startsWith('phaseContent.fr.json.phases[0]'))).toBe(true);
  });

  it('uses the curly apostrophe (’), never the straight one', () => {
    expect(offenders([...EN_COPY, ...FR_COPY], /\p{L}'\p{L}|s' /u)).toEqual([]);
  });

  it('uses "…", never three dots', () => {
    expect(offenders([...EN_COPY, ...FR_COPY], /\.\.\./)).toEqual([]);
  });

  it('never uses a hyphen as a dash between words', () => {
    expect(offenders([...EN_COPY, ...FR_COPY], /[\p{L},.] - [\p{L}]/u)).toEqual([]);
  });
});

describe('English copy', () => {
  it('keeps to weather and season words (the clinical season names aside)', () => {
    expect(offenders(withoutStormWord(EN_COPY, STORM_LINE.en), CLINICAL_WORDS)).toEqual([]);
  });

  it('is in US English', () => {
    expect(
      offenders(EN_COPY, /\b(cosy|energis\w*|colour\w*|favour\w*|flavour\w*|fibre|organis\w*|prioritis\w*|realis\w*|recognis\w*|centre|grey)\b/i)
    ).toEqual([]);
  });
});

describe('French copy', () => {
  it('keeps to weather and season words (the clinical season names aside)', () => {
    expect(offenders(withoutStormWord(FR_COPY, STORM_LINE.fr), CLINICAL_WORDS_FR)).toEqual([]);
  });

  it('says « tu », never « vous » (user, 2026-10-22)', () => {
    // « rendez-vous » isn't one.
    expect(offenders(FR_COPY, /(?<![\p{L}-])(vous|votre|vos)(?!\p{L})/iu)).toEqual([]);
  });

  it('puts a no-break space before ; : ! ? (never a plain space, never none)', () => {
    // \u00a0 rather than the narrow \u202f, which Fraunces (the titles) doesn't have.
    expect(offenders(FR_COPY, /(?<![\u00a0\u202f])[;:!?]/u)).toEqual([]);
  });

  it('quotes with « », a no-break space inside, never "…" or “…”', () => {
    expect(offenders(FR_COPY, /["“”]|«(?!\u00a0)|(?<!\u00a0)»/u)).toEqual([]);
  });
});

describe('the storm line, the one exception', () => {
  it('names the storm plainly in both languages, and is the only text to use that word', () => {
    for (const [copy, line, rule] of [
      [EN_COPY, STORM_LINE.en, CLINICAL_WORDS],
      [FR_COPY, STORM_LINE.fr, CLINICAL_WORDS_FR],
    ] as const) {
      expect(copy.find((c) => c.where === line.where)?.text).toMatch(line.word);
      expect(offenders(copy, rule)).toEqual([
        `${line.where}: ${copy.find((c) => c.where === line.where)!.text}`,
      ]);
    }
  });
});

describe('CLINICAL_WORDS', () => {
  it('catches the clinical words, the season names among them', () => {
    for (const word of ['Menstrual', 'menses', 'ovulation', 'Luteal', 'follicular', 'fertile', 'tampons', 'gynecologist']) {
      expect(word).toMatch(CLINICAL_WORDS);
    }
  });

  it('lets the weather and food words through', () => {
    for (const text of ['Your storm', 'Eggs, leafy greens', 'Light rain', 'Steady flowing energy']) {
      expect(text).not.toMatch(CLINICAL_WORDS);
    }
  });

  it('catches the French ones too, at word edges with accents', () => {
    for (const word of ['Règles', 'saignements', 'Menstruelle', 'ovulation', 'Lutéale', 'folliculaire', 'utérus', 'hormones']) {
      expect(word).toMatch(CLINICAL_WORDS_FR);
    }
    for (const text of ['Ton orage', 'Petite pluie', 'Des œufs, des légumes verts', 'Une énergie qui coule']) {
      expect(text).not.toMatch(CLINICAL_WORDS_FR);
    }
  });
});

// The code shows no text of its own: everything goes through t() (src/i18n), so both languages
// have it. Left in the code: route names, the brand, dev tools and developer-facing messages.
describe('no copy outside the catalogs', () => {
  const SRC = path.join(__dirname, '../..');
  const SKIPPED_DIRS = ['__tests__', 'dev', 'forecastSim', 'storyWalk', 'i18n', 'theme'];
  const ROUTE_NAMES = ['MainTabs', 'Journal', 'YourCycles', 'Onboarding', 'Home', 'Forecast', 'Season', 'Settings'];
  const ALLOWED = [
    /^Orage$/, // the brand, the same in every language
    /^(Android|iOS)$/, // the phone systems' names, the same in every language (Send feedback's build line)
    /^mailto:/, // Send feedback's email link
    /\(dev\)$/, // dev-only buttons (__DEV__)
    /^[MmLlHhVvCcSsQqTtAaZz0-9 .,-]+$/, // SVG paths
    /^xMidYMid/,
    /^rotate\(/,
    /^url\(#/,
    /^band-/,
    /^[a-z]+(\.[a-z]*)+( \.?[a-z]*)*$/i, // a message key built in a template: `season.${stage}.${phase}`
  ];

  const sourceFiles = (dir = SRC): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return SKIPPED_DIRS.includes(entry.name) ? [] : sourceFiles(full);
      return /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.generated.ts') ? [full] : [];
    });

  // Developer-facing text: errors, logs and refusals no screen shows (the screens only offer what's allowed).
  const isDevText = (node: ts.Node): boolean => {
    for (let n = node.parent; n; n = n.parent) {
      if (ts.isNewExpression(n) && /Error$/.test(n.expression.getText())) return true;
      if (ts.isCallExpression(n) && /^console\./.test(n.expression.getText())) return true;
      if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || ts.isImportTypeNode(n)) return true;
      if (ts.isCallExpression(n) && /^(require|jest\.\w+)$/.test(n.expression.getText())) return true;
      if (ts.isPropertyAssignment(n) && n.name.getText() === 'reason') return true;
    }
    return false;
  };

  // Strings that read as words: with a space, or a capitalised word. Ids, keys and style values
  // ('menstrual', 'space-between', 'cloud-rain') are left out.
  const looksLikeCopy = (text: string) => /[A-Za-z]/.test(text) && (/\s/.test(text.trim()) || /^[A-Z][a-z’']/.test(text));

  const leftovers = sourceFiles().flatMap((file) => {
    const code = fs.readFileSync(file, 'utf8');
    const tree = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const found: string[] = [];
    const add = (node: ts.Node, text: string) => {
      const trimmed = text.trim();
      if (!looksLikeCopy(trimmed) || isDevText(node) || ROUTE_NAMES.includes(trimmed)) return;
      if (ALLOWED.some((rule) => rule.test(trimmed))) return;
      const { line } = tree.getLineAndCharacterOfPosition(node.getStart());
      found.push(`${path.relative(SRC, file)}:${line + 1}: ${trimmed}`);
    };
    const visit = (node: ts.Node) => {
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) add(node, node.text);
      else if (ts.isTemplateExpression(node)) add(node, [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(' '));
      else if (ts.isJsxText(node)) add(node, node.text);
      ts.forEachChild(node, visit);
    };
    visit(tree);
    return found;
  });

  it('leaves every visible text to the catalogs', () => {
    expect(leftovers).toEqual([]);
  });
});

describe('app name', () => {
  it('shows as "Orage" on the phone and in the stores, with its ids unchanged', () => {
    expect(app.expo.name).toBe('Orage');
    expect(app.expo.slug).toBe('orage');
    expect(app.expo.android.package).toBe('app.orage');
    expect(app.expo.ios.bundleIdentifier).toBe('app.orage');
  });
});
