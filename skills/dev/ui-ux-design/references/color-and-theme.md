# Color and theme

Read this when you define or change color tokens, add dark mode or a theme, color a status, or choose chart colors.

## Defaults

| Setting | Default | Notes |
|---|---|---|
| Theme inputs | 3 | Base color, accent color and contrast. Every other color is derived. |
| Color space | OKLCH | Build ramps here, then check the rendered result in the browser. |
| Neutral chroma | 0.006 | A small brand tint. This is a judgement call, not Linear's value. |
| Accent chroma | 0.13 | Lower it if the accent leaves the sRGB gamut at its lightness. |
| Contrast input | 50 | Clamp between 30 and 100. 100 is the high-contrast theme. |
| Body text | 4.5:1 | Against the real background it sits on. |
| Large text (24px, or 18.66px bold) | 3:1 | WCAG 2.2. |
| Icons, control edges, focus ring | 3:1 | WCAG 1.4.11. |
| Subtle border | about 1.5:1 | Groups content only. Never the sole cue for a control. |

## Rules

### CO-3 Neutrals carry the interface, accent marks focus, selection and the primary action

Surfaces, text and borders use nearly achromatic neutrals. The accent appears on the primary action, the focus ring, the selected state and links.

- Do: Keep one primary action per screen, and dim navigation a step below the content.
- Don't: Tint every gray with the brand hue, or color every icon, badge, heading and chart series with the accent.
- Why: Linear's 2026 refresh moved to a warmer, less saturated gray and limited how much brand chroma feeds its neutrals. It noted that "too warm" risks looking muddy.

### CO-4 Name colors by role and keep raw palette values separate

Components read semantic tokens such as `--color-text-muted` and `--color-action-primary-hover`. Raw palette values live in one place and the token map points at them.

- Do: Give each role its own token: canvas, nav surface, raised surface, border, text, muted text, selected, accent, focus ring, status.
- Don't: Hard-code hex values in components, reuse one gray for text, border and fill, or name tokens by appearance (`--light-blue`).
- Why: A theme or dark mode then changes one map, not every component. Before you replace an existing token system, list its consumers.

| Role | Token | Rule |
|---|---|---|
| Canvas | `--color-bg` | Page background. |
| Navigation | `--color-surface-nav` | One step dimmer than canvas. |
| Raised | `--color-surface-raised` | Cards, popovers, dialogs. Lighter than canvas in dark mode. |
| Border | `--color-border` | Soft. Use spacing first. |
| Text | `--color-text`, `--color-text-muted` | Two tiers cover most screens. |
| Selected | `--color-selected-bg` | Low-chroma tint of the accent hue. |
| Accent | `--color-accent`, `--color-accent-fg` | Foreground is checked on the accent fill. |
| Focus | `--color-focus-ring` | Meets 3:1 on every surface it appears on. |
| Status | `--color-status-{success,warning,error,info}-{bg,border,text,icon}` | See CO-6. |

### CO-6 Status colors have their own roles and a non-color cue

Success, warning, error and info each get background, border, text, icon and action roles. Every status also shows an icon or a text label.

- Do: Keep the meaning identical across alerts, fields, badges, charts and notifications. Treat a destructive action and a validation error as separate roles when they behave differently.
- Don't: Distinguish states by red versus green alone, or reuse the accent for an error.
- Why: A red dot as the only cue that a deploy failed is invisible to users with a color vision deficiency.

### CO-9 Contrast is measured on the real background in the real state

Check every text and icon color against the surface it sits on, in hover, selected, disabled and tinted-status states, in both modes. Run a contrast tool, then look at the screen.

- Do: Check screenshots of full screens, and in `forced-colors: active` keep a visible border and focus ring on controls.
- Don't: Approve a palette from swatches, or place muted text on a tinted panel without measuring it.
- Why: A passing ratio does not make a coherent hierarchy, and a coherent-looking palette can fail contrast.

### CO-5 Every control role defines all its states

Define default, hover, pressed, selected, focus-visible, disabled, invalid and loading for each control role. Hover and pressed carry more contrast than rest.

- Do: Render a disabled control with the muted text role, and show the reason inline.
- Don't: Use opacity alone for disabled, or a hover that lowers contrast.
- Why: Low opacity over an arbitrary background can make a label unreadable and blurs "disabled" with "muted".

### CO-7 Dark mode is tuned, not inverted

Assign the same roles new dark values. Raised surfaces are lighter than the canvas, and borders and shadows carry less depth.

- Do: Set `color-scheme: dark` for native controls, and recheck images, logos, charts and the focus ring. Keep text slightly below pure white and the canvas above pure black.
- Don't: Invert light values, or reuse the light accent unchanged.
- Why: Linear made text and neutral icons darker in light mode and lighter in dark mode to keep contrast. Light and dark are two tuned systems.

### CO-1 Derive the theme from a few perceptual inputs

Define a theme by base color, accent color and contrast. Each derived role is a fixed lightness step from the base, scaled by contrast, in OKLCH.

- Do: Expose the contrast input, and map `prefers-contrast: more` to 100.
- Don't: Set every token by hand for each theme, or fake elevation with opacity over arbitrary backgrounds.
- Why: Linear went from 98 variables per theme to three inputs, and raising contrast gave a high-contrast theme at no extra cost.

```ts
export function deriveTheme(hue: number, accentHue: number, contrast: number, mode: "light" | "dark", chroma = 0.006) {
  const c = contrast / 100;
  const L = mode === "light"
    ? { bg: 0.985, nav: 0.973 - 0.02 * c, raised: 1, border: 0.93 - 0.12 * c, text: 0.32 - 0.2 * c, muted: 0.62 - 0.22 * c, selected: 0.95 - 0.03 * c, accent: 0.55 - 0.08 * c, fg: 0.99 }
    : { bg: 0.2 - 0.05 * c, nav: 0.18 - 0.06 * c, raised: 0.24 - 0.04 * c, border: 0.29 + 0.1 * c, text: 0.86 + 0.12 * c, muted: 0.62 + 0.12 * c, selected: 0.27 + 0.04 * c, accent: 0.62 + 0.06 * c, fg: 0.16 };
  const n = (l: number, k = 1) => `oklch(${l.toFixed(3)} ${(chroma * k).toFixed(3)} ${hue})`;
  return {
    "--color-bg": n(L.bg), "--color-surface-nav": n(L.nav), "--color-surface-raised": n(L.raised, 0.6),
    "--color-border": n(L.border), "--color-text": n(L.text, 0.8), "--color-text-muted": n(L.muted),
    "--color-selected-bg": `oklch(${L.selected.toFixed(3)} 0.035 ${accentHue})`,
    "--color-accent": `oklch(${L.accent.toFixed(3)} 0.13 ${accentHue})`,
    "--color-accent-fg": `oklch(${L.fg} 0 0)`,
  };
}
```

The steps are an illustration, not Linear's formulas. At contrast 50, muted text on every surface this function produces passes 4.5:1 in both modes. At contrast 30, muted text on the navigation and selected rows in light mode falls to 4.1 to 4.3:1, so recheck after changing any step.

### CO-2 Use a perceptual color space so equal lightness looks equal

Build ramps in OKLCH or LCH. At the same lightness, hues then look about equally light, so contrast does not vary by hue.

- Do: Keep one lightness for every categorical or status hue in a set, then vary chroma and hue.
- Don't: Build ramps in HSL, where yellow and blue at 50% lightness look nothing alike.
- Why: In HSL, contrast changes with hue at the same lightness value, so one threshold cannot hold across a palette.

### CO-8 Chart colors encode data, not decoration

Use categorical colors only for distinct peer categories, sequential ramps for magnitude, and diverging ramps around a meaningful midpoint.

- Do: Add direct labels, shapes, line styles or values so color is not the only key. Keep adjacent and small marks distinguishable at their real size.
- Don't: Use an arbitrary rainbow, or use status colors for series that are not statuses.
- Why: Color-vision simulation helps, but it is not proof. Test consequential charts with real users.

## Check before shipping

- [ ] No component contains a hard-coded color, and tokens are named by role.
- [ ] The accent appears only on the primary action, focus, selection and links.
- [ ] Neutrals show at most a faint brand tint.
- [ ] Every status shows an icon or label as well as color.
- [ ] Body text is at least 4.5:1, and icons, control edges and the focus ring are at least 3:1, in every state.
- [ ] Hover, pressed, selected, focus-visible, disabled and invalid states all exist and look different.
- [ ] A disabled control is readable and explains why inline.
- [ ] Dark mode is a tuned palette, and images, charts and native controls follow it.
- [ ] `prefers-contrast: more` raises contrast, and controls stay visible in `forced-colors: active`.
- [ ] Chart colors are legible without color, and status colors appear only for statuses.
