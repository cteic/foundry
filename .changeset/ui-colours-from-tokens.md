---
'@cteic/ui': major
---

Take every colour from `@cteic/tokens`. @cteic/ui now owns no colour values: each component reads a `--cteic-color-<role>` custom property, and `styles.css` ships the default light and dark themes of `@cteic/tokens`. To use another theme, import `@cteic/ui/components.css`, which has no colours, and load the CSS that `toCss` writes for your `createTheme` result.

Breaking changes:

- Every colour changes to the `@cteic/tokens` default (Radix slate and indigo). The table below lists each one. Every text pair still meets WCAG AA.
- `@cteic/ui/tokens` keeps its exports. `colors.light` and `colors.dark` now hold the `@cteic/tokens` defaults, and `ColorRole` comes from `@cteic/tokens`.
- The system dark theme now applies only when the page root has no `data-cteic-theme` attribute. Before, any value other than `light` let it apply.
- `styles.css` also declares the `@cteic/tokens` easing and duration properties, such as `--cteic-ease-out` and `--cteic-duration-enter`.

| Role             | Light before | Light after | Dark before | Dark after |
| ---------------- | ------------ | ----------- | ----------- | ---------- |
| `bg`             | `#ffffff`    | `#fcfcfd`   | `#0b0f17`   | `#111113`  |
| `surface`        | `#f6f7f9`    | `#f9f9fb`   | `#111827`   | `#18191b`  |
| `text`           | `#111827`    | `#1c2024`   | `#f3f4f6`   | `#edeef0`  |
| `textMuted`      | `#4b5563`    | `#60646c`   | `#9ca3af`   | `#b0b4ba`  |
| `border`         | `#e5e7eb`    | `#d9d9e0`   | `#1f2937`   | `#363a3f`  |
| `borderStrong`   | `#6b7280`    | `#8b8d98`   | `#6b7280`   | `#696e77`  |
| `focus`          | `#1d4ed8`    | `#3e63dd`   | `#93c5fd`   | `#3e63dd`  |
| `primary`        | `#1d4ed8`    | `#3e63dd`   | `#60a5fa`   | `#9eb1ff`  |
| `primaryHover`   | `#1e40af`    | `#3358d4`   | `#93c5fd`   | `#d6e1ff`  |
| `onPrimary`      | `#ffffff`    | `#ffffff`   | `#0b0f17`   | `#111113`  |
| `secondary`      | `#f3f4f6`    | `#f0f0f3`   | `#1f2937`   | `#212225`  |
| `secondaryHover` | `#e5e7eb`    | `#e8e8ec`   | `#374151`   | `#272a2d`  |
| `onSecondary`    | `#111827`    | `#1c2024`   | `#f3f4f6`   | `#edeef0`  |
| `danger`         | `#b91c1c`    | `#ce2c31`   | `#f87171`   | `#e5484d`  |
| `dangerHover`    | `#991b1b`    | `#641723`   | `#fca5a5`   | `#ec5d5e`  |
| `onDanger`       | `#ffffff`    | `#ffffff`   | `#0b0f17`   | `#111113`  |
| `errorText`      | `#b91c1c`    | `#ce2c31`   | `#fca5a5`   | `#ff9592`  |
| `neutralBg`      | `#f3f4f6`    | `#f0f0f3`   | `#1f2937`   | `#212225`  |
| `neutralText`    | `#374151`    | `#60646c`   | `#e5e7eb`   | `#b0b4ba`  |
| `successBg`      | `#dcfce7`    | `#e6f6eb`   | `#14532d`   | `#132d21`  |
| `successText`    | `#166534`    | `#193b2d`   | `#bbf7d0`   | `#3dd68c`  |
| `warningBg`      | `#fef3c7`    | `#fff7c2`   | `#78350f`   | `#302008`  |
| `warningText`    | `#92400e`    | `#4f3422`   | `#fde68a`   | `#ffca16`  |
| `dangerBg`       | `#fee2e2`    | `#feebec`   | `#7f1d1d`   | `#3b1219`  |
| `dangerText`     | `#991b1b`    | `#ce2c31`   | `#fecaca`   | `#ff9592`  |
| `infoBg`         | `#dbeafe`    | `#e6f4fe`   | `#1e3a8a`   | `#0d2847`  |
| `infoText`       | `#1e40af`    | `#113264`   | `#bfdbfe`   | `#70b8ff`  |
