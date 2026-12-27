"use client";

import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme } from "@astryxdesign/core/theme";
import { ThemeProvider } from "@mui/material/styles";
import { MotionConfig } from "motion/react";
import Link from "next/link";
import type { ReactNode } from "react";
import { brandTheme } from "./brand/brand";
import { muiTheme } from "./theme";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <Theme theme={brandTheme} mode="dark">
      <ThemeProvider theme={muiTheme}>
        <LinkProvider component={Link}>
          <MotionConfig reducedMotion="user">{children}</MotionConfig>
        </LinkProvider>
      </ThemeProvider>
    </Theme>
  );
}
