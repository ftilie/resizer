"use client";

import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import { ThemeProvider } from "@mui/material/styles";
import { MotionConfig } from "motion/react";
import Link from "next/link";
import type { ReactNode } from "react";
import { muiTheme } from "./theme";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <Theme theme={neutralTheme} mode="dark">
      <ThemeProvider theme={muiTheme}>
        <LinkProvider component={Link}>
          <MotionConfig reducedMotion="user">{children}</MotionConfig>
        </LinkProvider>
      </ThemeProvider>
    </Theme>
  );
}
