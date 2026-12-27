"use client";

import { Heading } from "@astryxdesign/core/Heading";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import { useMemo, useState, type ReactNode } from "react";
import { sizeError } from "../lib/geometry";
import { outputName, saveFile, shareFile, type OutputFormat } from "../lib/imageProcessor";
import { initialSettings, type SourceImage } from "../lib/settings";
import { useResizer } from "../lib/useResizer";
import { DownloadBar } from "./DownloadOptions/DownloadBar";
import { ExportControls } from "./DownloadOptions/ExportControls";
import { PreviewCanvas } from "./PreviewCanvas";
import { FitControls } from "./ResizerControls/FitControls";
import { SizeControls } from "./ResizerControls/SizeControls";

type PanelId = "size" | "fit" | "export";

interface EditorProps {
  source: SourceImage;
  /** Tells the parent whether there are edits that were not downloaded. */
  onUnsavedChange: (isUnsaved: boolean) => void;
}

/**
 * Fills the screen without page scrolling. When stacked, the preview stays on
 * top and tabs switch between the controls; when wide, all controls show.
 */
export function Editor({ source, onUnsavedChange }: EditorProps) {
  const [settings, setSettings] = useState(() => initialSettings(source.bitmap));
  const [format, setFormat] = useState<OutputFormat>("image/jpeg");
  const [quality, setQuality] = useState(90);
  const [tab, setTab] = useState<PanelId>("size");
  const output = useMemo(
    () => ({ format, quality, background: settings.background }),
    [format, quality, settings.background],
  );
  const resizer = useResizer(source, settings, output);
  const fileName = outputName(source.name, settings.size, format);

  /** Wraps a setter so that using it marks the image as edited. */
  function editing<T>(set: (value: T) => void) {
    return (value: T) => {
      set(value);
      onUnsavedChange(true);
    };
  }

  async function download() {
    const file = resizer.file ?? (await resizer.renderFull());
    if (!file) return;
    saveFile(file, fileName);
    onUnsavedChange(false);
  }

  async function share(file: Blob) {
    if (await shareFile(file, fileName)) onUnsavedChange(false);
  }

  const panels: { id: PanelId; title: string; content: ReactNode }[] = [
    { id: "size", title: "Size", content: <SizeControls source={source.bitmap} settings={settings} onChange={editing(setSettings)} /> },
    { id: "fit", title: "Fit", content: <FitControls source={source.bitmap} settings={settings} onChange={editing(setSettings)} /> },
    {
      id: "export",
      title: "Export",
      content: (
        <ExportControls
          format={format}
          onFormatChange={editing(setFormat)}
          quality={quality}
          onQualityChange={editing(setQuality)}
          isDisabled={resizer.isRenderingFull}
        />
      ),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-body pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] wide:grid wide:grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)] wide:grid-rows-[minmax(0,1fr)_auto]">
      <h1 className="sr-only">Edit {source.name}</h1>
      <PreviewCanvas
        source={source}
        size={settings.size}
        resizer={resizer}
        className="min-h-0 flex-1 wide:col-start-2 wide:row-span-2 wide:row-start-1"
      />
      <Tabs
        value={tab}
        onChange={(_, next: PanelId) => setTab(next)}
        variant="fullWidth"
        aria-label="Settings"
        className="shrink-0 rounded-t-3xl border-t border-border bg-surface wide:!hidden"
      >
        {panels.map(({ id, title }) => (
          <Tab key={id} value={id} label={title} id={`tab-${id}`} aria-controls={`panel-${id}`} />
        ))}
      </Tabs>
      <div className="flex flex-col gap-8 overflow-y-auto overscroll-contain bg-surface p-4 stacked:h-[clamp(11.5rem,27dvh,16rem)] stacked:shrink-0 wide:border-r wide:border-border wide:p-6">
        {panels.map(({ id, title, content }) => (
          <section
            key={id}
            id={`panel-${id}`}
            aria-labelledby={`heading-${id}`}
            className={`flex flex-col gap-4 ${id === tab ? "" : "stacked:hidden"}`}
          >
            <Heading level={2} id={`heading-${id}`} className="stacked:sr-only">{title}</Heading>
            {content}
          </section>
        ))}
      </div>
      <DownloadBar
        resizer={resizer}
        isDisabled={sizeError(settings.size) !== null}
        onDownload={download}
        onShare={share}
      />
    </div>
  );
}
