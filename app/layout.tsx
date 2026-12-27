import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import type { Metadata, Viewport } from "next";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Resizer: content-aware image resizing",
  description: "Resize, crop, pad or content-aware resize images in your browser. Your images are never uploaded.",
};

export const viewport: Viewport = {
  themeColor: "#0b0b0f",
  // Lets the page reach under the notch; the layout pads for the safe areas.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Safari shows the html background when the page is pulled past its edges, so
    // the theme has to start here.
    <html lang="en" data-theme="dark" data-astryx-theme="brand" className="bg-ink">
      {/* Browser extensions such as ColorZilla add attributes to body before React loads. */}
      <body suppressHydrationWarning>
        <AppRouterCacheProvider options={{ enableCssLayer: true }}>
          <Providers>{children}</Providers>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
