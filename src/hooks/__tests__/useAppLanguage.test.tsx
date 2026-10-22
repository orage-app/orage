jest.mock('react-native-mmkv', () => {
  const { createMockMMKV } = jest.requireActual('react-native-mmkv/lib/createMMKV/createMockMMKV');
  return { createMMKV: () => createMockMMKV() };
});
let mockPhoneLanguages = ['en-US'];
jest.mock('expo-localization', () => ({ useLocales: () => mockPhoneLanguages.map((languageTag) => ({ languageTag })) }));

import { Text } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { getLanguage, setLanguage, t } from '../../i18n';
import { usePrefsStore } from '../../store/prefsStore';
import { useAppLanguage } from '../useAppLanguage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// A screen under the hook: its text is read in the language the hook set, in the same render.
function Screen() {
  const language = useAppLanguage();
  return <Text>{`${language}: ${t('date.today')}`}</Text>;
}

function render(): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<Screen />);
  });
  return tree;
}
const shown = (tree: ReactTestRenderer) => tree.root.findByType(Text).props.children;

afterEach(() => {
  act(() => usePrefsStore.getState().setLanguage('auto'));
  mockPhoneLanguages = ['en-US'];
  setLanguage('en');
});

describe('useAppLanguage', () => {
  it('« Automatique »: the phone’s language, English when it’s neither', () => {
    mockPhoneLanguages = ['fr-FR'];
    expect(shown(render())).toBe('fr: Aujourd’hui');
    mockPhoneLanguages = ['de-DE'];
    expect(shown(render())).toBe('en: Today');
  });

  it('a language picked in Settings wins over the phone’s, and the screens follow it at once', () => {
    mockPhoneLanguages = ['en-GB'];
    const tree = render();
    expect(shown(tree)).toBe('en: Today');
    act(() => usePrefsStore.getState().setLanguage('fr'));
    expect(shown(tree)).toBe('fr: Aujourd’hui');
    expect(getLanguage()).toBe('fr');
    act(() => usePrefsStore.getState().setLanguage('auto'));
    expect(shown(tree)).toBe('en: Today');
  });
});
