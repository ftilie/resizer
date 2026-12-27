"use client";

import { createTheme } from "@mui/material/styles";

// Fingers need larger targets than a mouse pointer.
const TOUCH = "@media (pointer: coarse)";

const SELECTED = {
  backgroundColor: "var(--color-text-primary)",
  color: "var(--color-background-body)",
};

const status = (name: "error" | "warning" | "info" | "success") => ({
  main: `var(--color-${name})`,
  light: `var(--color-${name})`,
  dark: `var(--color-text-${name})`,
  contrastText: `var(--color-on-${name})`,
});

/**
 * MUI reads its values from the Astryx tokens, so both libraries look the same.
 * Selected options are white; red is kept for the main action.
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
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: "var(--radius-full)", [TOUCH]: { minHeight: 44 } },
        outlined: { color: "var(--color-text-primary)", borderColor: "var(--color-border-control)" },
        contained: {
          "&:not(.Mui-disabled)": {
            backgroundImage: "linear-gradient(var(--brand-red), var(--brand-red-deep))",
            boxShadow: "0 6px 24px -6px var(--brand-red)",
          },
          "&:hover": { filter: "brightness(1.1)" },
        },
      },
    },
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: {
          padding: 4,
          gap: 4,
          borderRadius: "var(--radius-container)",
          backgroundColor: "var(--color-background-muted)",
        },
        grouped: { margin: 0, border: 0, borderRadius: "calc(var(--radius-container) - 4px) !important" },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          border: 0,
          borderRadius: "var(--radius-element)",
          backgroundColor: "var(--color-background-muted)",
          color: "var(--color-text-secondary)",
          transition: "background-color 150ms, color 150ms",
          [TOUCH]: { minHeight: 44 },
          "&.MuiToggleButtonGroup-grouped": { backgroundColor: "transparent", [TOUCH]: { minHeight: 40 } },
          "&:hover": { color: "var(--color-text-primary)" },
          "&.Mui-selected, &.Mui-selected:hover, &.MuiToggleButtonGroup-grouped.Mui-selected": SELECTED,
        },
      },
    },
    MuiTab: { styleOverrides: { root: { "&.Mui-selected": { color: "var(--color-text-primary)" } } } },
    MuiTabs: { styleOverrides: { indicator: { height: 3, borderRadius: 3 } } },
    MuiSlider: {
      styleOverrides: {
        thumb: { backgroundColor: "var(--color-text-primary)", width: 18, height: 18 },
        rail: { backgroundColor: "var(--color-border-control)", opacity: 1 },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: "var(--radius-element)",
          backgroundColor: "var(--color-background-muted)",
          "&.Mui-focused:not(.Mui-error) .MuiOutlinedInput-notchedOutline": { borderColor: "var(--color-text-primary)" },
        },
        notchedOutline: { borderColor: "var(--color-border)" },
      },
    },
    MuiInputLabel: { styleOverrides: { root: { "&.Mui-focused:not(.Mui-error)": { color: "var(--color-text-primary)" } } } },
    MuiDialog: {
      styleOverrides: { paper: { borderRadius: "var(--radius-page)", backgroundColor: "var(--color-background-popover)", backgroundImage: "none" } },
    },
    MuiDialogActions: { styleOverrides: { root: { padding: "0 24px 24px" } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: "var(--radius-container)" } } },
  },
});
