import { StyleSheet } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import ConfirmCard from '../ConfirmCard';
import HandButton from '../HandButton';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// TEST_FINDINGS P13: « Continuer à écrire » and « Fermer » side by side were too wide for the card;
// the buttons go one under the other when they don't fit.
describe('ConfirmCard', () => {
  it('lets its buttons wrap, centred', () => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = create(
        <ConfirmCard
          visible
          message="Fermer sans enregistrer la page du jour ?"
          confirmLabel="Fermer"
          cancelLabel="Continuer à écrire"
          onConfirm={() => {}}
          onCancel={() => {}}
        />
      );
    });
    const buttons = tree.root.findAllByType(HandButton);
    expect(buttons).toHaveLength(2);
    const row = buttons[0].parent!;
    expect(buttons[1].parent).toBe(row);
    expect(StyleSheet.flatten(row.props.style)).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' });
  });
});
