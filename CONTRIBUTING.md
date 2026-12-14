# Contributing

Thank you for wanting to help. Orage is small and run by one person, so please open an issue before a large change, to agree on it first. Bug reports and fixes are always welcome.

## Before a pull request

- `npm test` passes. A fix or a new rule comes with its test; pure logic lives in `src/domain/` and is tested there.
- `npx tsc --noEmit` passes.
- `npm run lint` passes (Expo's ESLint rules: hooks and imports, no style rules).
- For anything that touches Android dependencies: `npm run check:google-free` after a release build.

## House rules

- **No Google libraries, no network, no tracking.** Orage is made to ship on F-Droid and collects nothing. A new dependency must work offline and carry no Google Play Services or Firebase.
- **The voice.** Orage speaks in weather and seasons ("your storm", winter, spring, summer, autumn), never in medical words, in anything the app shows. `src/content/__tests__/copy.test.ts` checks every visible string (also the curly ’, “…” for an ellipsis, no hyphen as a dash, US spelling).
- **The design.** Colors, sizes, spacing and fonts come from `src/theme`, never raw values. Fonts take their weight from `fontFamily`, not `fontWeight`.
- **Saved data.** Stores read through `getCheckedJSON` with a check in `src/domain/dataValidation.ts`; a new saved field needs its check, or it's dropped at launch.
- **Art.** New art needs a free licence and a row in `assets/LICENSE.md` (a test checks it).

## Licence

By contributing, you agree that your code is under the [MIT licence](LICENSE) and your art under the licence listed for its folder in [assets/LICENSE.md](assets/LICENSE.md).
