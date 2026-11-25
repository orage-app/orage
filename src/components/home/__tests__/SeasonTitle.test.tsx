import { Text } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { getPhaseContent, getPhaseLabel } from '../../../domain/phaseContent';
import { setLanguage, t } from '../../../i18n';
import SeasonTitle from '../SeasonTitle';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mockSheet = { presented: 0 };
jest.mock('../../ui', () => {
  const { View } = jest.requireActual('react-native');
  const SheetModal = ({ sheetRef, children }: { sheetRef: { current: unknown }; children: unknown }) => {
    sheetRef.current = { present: () => (mockSheet.presented += 1), dismiss: () => undefined };
    return <View testID="sheet">{children}</View>;
  };
  return { SheetModal };
});

const texts = (tree: ReactTestRenderer) => tree.root.findAllByType(Text).map((node) => node.props.children);

function render(language: 'en' | 'fr') {
  setLanguage(language);
  const label = getPhaseLabel('follicular');
  const summary = getPhaseContent('follicular').overview.summary;
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<SeasonTitle title="Spring" phaseLabel={label} dayText="Day 10 of 28" explanation={summary} />);
  });
  return { tree, label, summary };
}

// Tester feedback T5: the season's own name ("Follicular") opens a sheet that explains it.
describe('SeasonTitle', () => {
  beforeEach(() => {
    mockSheet.presented = 0;
  });
  afterAll(() => setLanguage('en'));

  it.each(['en', 'fr'] as const)('keeps the subtitle line as it was, in %s', (language) => {
    const { tree, label } = render(language);
    expect(texts(tree).join('')).toContain(t('season.subtitle', { phase: label, day: 'Day 10 of 28' }));
  });

  it('opens the explanation from the season’s name only, as a button', () => {
    const { tree, label, summary } = render('en');
    const button = tree.root.find((node) => node.props.accessibilityRole === 'button');
    expect(button.props.accessibilityLabel).toBe(label);
    expect(button.props.accessibilityHint).toBe(t('home.seasonExplainHint'));
    expect(button.findAllByType(Text).map((node) => node.props.children)).toEqual([label]);
    act(() => button.props.onPress());
    expect(mockSheet.presented).toBe(1);
    const sheet = tree.root.findByProps({ testID: 'sheet' });
    expect(sheet.findAllByType(Text).map((node) => node.props.children)).toEqual([label, summary]);
  });
});
