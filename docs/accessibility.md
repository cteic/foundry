# Accessibility standard

Every cteic component and product meets WCAG 2.2 level AA, then goes further where this page says so. When a library default fails a rule here, the rule wins. For example, white text on Radix step 9 blue gives 3.26:1, so `@cteic/tokens` uses a darker fill or dark text.

This page starts from two public guides and adds rules of our own.

| Source                                                                                                                          | What it gives us                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [Government of Ireland Design System, foundations](https://ds.services.gov.ie/foundations/#accessibility)                       | Type sizes in rem, a line height of 1.5, lines of 50 to 75 characters                            |
| [UK Government Communications, accessibility standards](https://www.communications.gov.uk/publication/accessibility-standards/) | WCAG 2.2 AA as the baseline, contrast numbers, plain language rules, limits on colour and motion |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/)                                                                                       | The success criteria the rules below cite                                                        |

## Rules for components

"Source" names the guide or the WCAG criterion. "Ours" marks a rule that goes past both guides.

| Id  | Rule                                                                                                              | Source            |
| --- | ----------------------------------------------------------------------------------------------------------------- | ----------------- |
| A1  | Text has 4.5:1 contrast on its background                                                                         | UK, WCAG 1.4.3    |
| A2  | A control's boundary and focus ring have 3:1 contrast against adjacent colours, as applicable to their placement  | UK, WCAG 1.4.11   |
| A3  | Colour is never the only sign. An invalid field also gets a thicker border and an error in words                  | UK, WCAG 1.4.1    |
| A4  | A disabled control has a sign other than fading. Ours loses its fill and gets a dashed outline                    | UK                |
| A5  | Every focusable element shows a 2px focus ring for keyboard users                                                 | WCAG 2.4.7        |
| A6  | Everything works from the keyboard                                                                                | WCAG 2.1.1        |
| A7  | The default control is at least 44px tall. Every control target is at least 24 by 24px                            | Ours, WCAG 2.5.8  |
| A8  | Font sizes and spacing are in rem on the web, so they follow the reader's text size                               | UK, Ireland       |
| A9  | Form labels, hints and errors are at least 16px. 14px is for badges and dense tables only                         | Ireland, ours     |
| A10 | A control's height is a minimum, never fixed, so wrapped or enlarged text fits                                    | WCAG 1.4.12       |
| A11 | Every input has a visible label that is also its accessible name                                                  | WCAG 3.3.2        |
| A12 | A hint and an error are tied to their input, and an error is announced when it appears                            | WCAG 3.3.1, 4.1.3 |
| A13 | A required field says "required" in words, not with a bare asterisk                                               | Ours, WCAG 3.3.2  |
| A14 | A status message, such as "Copied", is announced without moving focus, every time it happens                      | WCAG 4.1.3        |
| A15 | Animation covers only transform and opacity, lasts under 300ms, and stops for a reader who asks for less motion   | UK, ours          |
| A16 | Body text has a line height of 1.5 and lines of no more than 75 characters                                        | Ireland           |
| A17 | Built-in text is plain: short sentences, sentence case, no "don't" or "can't", no jargon. A page can translate it | UK                |
| A18 | A component renders the native element for its job: `button`, `label`, `input`, `table` with a caption            | WCAG 1.3.1, 4.1.2 |

The guides also cover documents, video, social media and print. Those parts do not apply to components and are not listed here.

## Where each rule is checked

Build checks include planned checks marked as not built yet. Verify those rules before release until their checks exist.

| Check                                                | Rules                      | Where it lives                                                                       |
| ---------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------ |
| Contrast of every colour pair, in every theme        | A1, A2                     | `@cteic/tokens`: `auditTheme` and its tests                                          |
| Motion limits                                        | A15                        | `@cteic/tokens`: motion tests                                                        |
| Rem units in generated CSS                           | A8                         | `@cteic/tokens`: CSS generator tests                                                 |
| Roles, names, states, keyboard use and announcements | A6, A11 to A14, A18        | The component's own tests, which query by role and name                              |
| Control sizes                                        | A7                         | The UI package's config tests                                                        |
| Form label, hint and error font sizes                | A9                         | Not built yet: UI component tests for the 16px minimum                               |
| Controls grow with wrapped or enlarged text          | A10                        | Not built yet: UI component tests for minimum, not fixed, heights                    |
| Body text line height and line length                | A16                        | Not built yet: component and product browser tests for 1.5 and at most 75 characters |
| Markup mistakes in product code                      | A11, A18                   | Not built yet: accessibility lint rules in `@cteic/eslint-config`                    |
| A whole page in a real browser                       | A1 to A6, where detectable | Each product: the axe scan that [product-playbook.md](product-playbook.md) requires  |

## What needs a person

Do these checks before every release, including while the planned build checks are missing.

- Use each new component with VoiceOver on iOS and macOS, and with TalkBack on Android.
- Zoom the page to 200 percent and narrow it to 320px. Nothing may be cut off.
- At default text size, check that form labels, hints and errors are at least 16px (A9).
- Check that controls have a minimum rather than a fixed height, and grow to fit wrapped or enlarged text (A10).
- Check that body text has a line height of 1.5 and no rendered line exceeds 75 characters (A16).
- Use the keyboard to focus every focusable element. Check that its focus indicator is visible, at least 2px wide, and has 3:1 contrast against adjacent colours as applicable to its placement (A2, A5).
- Turn on reduced motion in the system settings and confirm that nothing moves.
- Turn on Windows high contrast mode and confirm that every control still has an outline.
- Read every built-in string against rule A17.

## Add a rule

1. Add a row to the rules table with the next id and its source.
2. Add the check to the table below it. If no build can check it, add it to the list for a person.
3. Fix every component that breaks it in the same change.
