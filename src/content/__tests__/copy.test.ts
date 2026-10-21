import fs from 'fs';
import path from 'path';
import ts from 'typescript';
import app from '../../../app.json';
import source from '../phaseContent.source.json';
import { CLINICAL_WORDS } from '../../domain/clinicalWords';

// The voice and typography rules (docs/COPY_REVIEW.md), checked over every string the app can
// show: string literals, template text and JSX text in src/, outside tests and dev tools.
const SRC = path.join(__dirname, '../..');

function sourceFiles(dir = SRC): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return ['__tests__', 'dev', 'forecastSim', 'storyWalk'].includes(entry.name) ? [] : sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.generated.ts') ? [full] : [];
  });
}

// Developer-facing text: errors and logs never reach the screen.
function isDevText(node: ts.Node): boolean {
  for (let n = node.parent; n; n = n.parent) {
    if (ts.isNewExpression(n) && /Error$/.test(n.expression.getText())) return true;
    if (ts.isCallExpression(n) && /^console\./.test(n.expression.getText())) return true;
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || ts.isImportTypeNode(n)) return true;
    if (ts.isCallExpression(n) && /^(require|jest\.\w+)$/.test(n.expression.getText())) return true;
  }
  return false;
}

interface Copy {
  where: string;
  text: string;
}

// Strings that read as words: with a space, or a capitalised word. Ids, keys and style values
// ('menstrual', 'space-between', 'cloud-rain') are left out.
const looksLikeCopy = (text: string) => /[A-Za-z]/.test(text) && (/\s/.test(text.trim()) || /^[A-Z][a-z’']/.test(text));

function copyIn(file: string): Copy[] {
  const code = fs.readFileSync(file, 'utf8');
  const tree = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: Copy[] = [];
  const add = (node: ts.Node, text: string) => {
    if (!looksLikeCopy(text) || isDevText(node)) return;
    const { line } = tree.getLineAndCharacterOfPosition(node.getStart());
    found.push({ where: `${path.relative(SRC, file)}:${line + 1}`, text: text.trim() });
  };
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) add(node, node.text);
    else if (ts.isTemplateExpression(node)) {
      add(node, [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(' '));
    } else if (ts.isJsxText(node)) add(node, node.text);
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}

// Every text in the season copy, clinical names aside (they stay as the small label, user).
function phaseCopy(value: unknown, where: string): Copy[] {
  if (typeof value === 'string') return looksLikeCopy(value) ? [{ where, text: value }] : [];
  if (Array.isArray(value)) return value.flatMap((item, i) => phaseCopy(item, `${where}[${i}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value)
      .filter(([key]) => key !== 'clinicalName')
      .flatMap(([key, item]) => phaseCopy(item, `${where}.${key}`));
  }
  return [];
}

const ALL_COPY: Copy[] = [...sourceFiles().flatMap(copyIn), ...phaseCopy(source, 'phaseContent.source.json')];

const offenders = (rule: RegExp) => ALL_COPY.filter((c) => rule.test(c.text)).map((c) => `${c.where}: ${c.text}`);

describe('app copy', () => {
  it('is found (the scan reads the screens)', () => {
    expect(ALL_COPY.some((c) => c.text === 'Your rhythm')).toBe(true);
    expect(ALL_COPY.some((c) => c.text.includes('Place your sky here'))).toBe(true);
    expect(ALL_COPY.some((c) => c.where.startsWith('phaseContent.source.json.phases[0]'))).toBe(true);
  });

  it('keeps to weather and season words (the clinical season names aside)', () => {
    expect(offenders(CLINICAL_WORDS)).toEqual([]);
  });

  it('uses the curly apostrophe (’), never the straight one', () => {
    expect(offenders(/[A-Za-z]'[A-Za-z]|s' /)).toEqual([]);
  });

  it('uses "…", never three dots', () => {
    expect(offenders(/\.\.\./)).toEqual([]);
  });

  it('never uses a hyphen as a dash between words', () => {
    expect(offenders(/[A-Za-z,.] - [A-Za-z]/)).toEqual([]);
  });

  it('is in US English', () => {
    expect(offenders(/\b(cosy|energis\w*|colour\w*|favour\w*|flavour\w*|fibre|organis\w*|prioritis\w*|realis\w*|recognis\w*|centre|grey)\b/i)).toEqual([]);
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
});

describe('app name', () => {
  it('shows as "Orage" on the phone and in the stores, with its ids unchanged', () => {
    expect(app.expo.name).toBe('Orage');
    expect(app.expo.slug).toBe('orage');
    expect(app.expo.android.package).toBe('app.orage');
    expect(app.expo.ios.bundleIdentifier).toBe('app.orage');
  });
});
