---
'@cteic/eslint-config': major
---

Add accessibility lint rules to the React preset. `@cteic/eslint-config/react` now runs every `eslint-plugin-jsx-a11y-x` rule in its strict set, plus `control-has-associated-label`, `no-aria-hidden-on-focusable` and `prefer-tag-over-role`, all at `error`. They catch missing labels and alt text, invalid ARIA attributes and roles, click handlers without keyboard support, `autoFocus`, and a `role` used where a native element exists.

To adopt it, fix the markup each rule reports. The plugin installs with this package.
