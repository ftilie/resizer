import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral";

const INK = "#0b0b0f";
const RED = "#e01e37";

/**
 * The Resizer brand: near-black surfaces, white for text and selections, and
 * red only for the logo and the main action. The app is always dark, so tokens
 * have one value instead of a light and dark pair.
 * Run `npm run build:theme` after changing this file.
 */
export const brandTheme = defineTheme({
  name: "brand",
  extends: neutralTheme,
  localTokens: {
    "--brand-ink": INK,
    "--brand-red": RED,
    "--brand-red-bright": "#ff4d61",
    "--brand-red-deep": "#b80f2a",
  },
  tokens: {
    "--color-background-body": INK,
    "--color-background-surface": "#15151b",
    "--color-background-card": "#15151b",
    "--color-background-popover": "#1d1d25",
    "--color-background-muted": "#ffffff0d",
    "--color-text-primary": "#f8f8fa",
    "--color-text-secondary": "#a6a6b3",
    "--color-text-disabled": "#62626f",
    "--color-border": "#ffffff14",
    "--color-border-control": "#ffffff29",
    "--color-border-emphasized": "#ffffff29",
    "--color-accent": RED,
    "--color-on-accent": "#ffffff",
    "--color-accent-muted": "#ff4d6124",
    "--color-text-accent": "#ff8593",
  },
});
