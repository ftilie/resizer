"use client";

import { createTheme } from "@mui/material/styles";

const status = (name: "error" | "warning" | "info" | "success") => ({
  main: `var(--color-${name})`,
  light: `var(--color-${name})`,
  dark: `var(--color-text-${name})`,
  contrastText: `var(--color-on-${name})`,
});

/**
 * MUI reads its values from the Astryx tokens, so both libraries look the same.
 */
export const muiTheme = createTheme({
  cssVariables: { nativeColor: true },
  palette: {
    primary: {
      main: "var(--color-accent)",
      light: "var(--color-accent)",
      dark: "var(--color-accent)",
      contrastText: "var(--color-on-accent)",
    },
    error: status("error"),
    warning: status("warning"),
    info: status("info"),
    success: status("success"),
    text: {
      primary: "var(--color-text-primary)",
      secondary: "var(--color-text-secondary)",
      disabled: "var(--color-text-disabled)",
    },
    background: { default: "var(--color-background-body)", paper: "var(--color-background-surface)" },
    divider: "var(--color-border)",
    action: {
      active: "var(--color-text-secondary)",
      hover: "var(--color-overlay-hover)",
      selected: "var(--color-overlay-pressed)",
      disabled: "var(--color-text-disabled)",
      disabledBackground: "var(--color-neutral)",
    },
  },
  typography: { fontFamily: "var(--font-family-body)", button: { textTransform: "none", fontWeight: 600 } },
});
