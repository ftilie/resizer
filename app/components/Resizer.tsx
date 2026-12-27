"use client";

import { AppShell } from "@astryxdesign/core/AppShell";
import { TopNav } from "@astryxdesign/core/TopNav";
import AddPhotoIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import Button from "@mui/material/Button";
import Link from "next/link";
import { useState, type MouseEvent } from "react";
import { decodeImage } from "../lib/imageProcessor";
import type { SourceImage } from "../lib/settings";
import { DiscardDialog } from "./DiscardDialog";
import { Editor } from "./Editor";
import { ImageUploader } from "./ImageUploader";

/** Shows the landing page until an image is chosen, then the editor. */
export function Resizer() {
  const [source, setSource] = useState<SourceImage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUnsaved, setIsUnsaved] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);

  async function open(getFile: () => File | Promise<File>) {
    setError(null);
    setIsLoading(true);
    try {
      const file = await getFile();
      const bitmap = await decodeImage(file);
      setSource({ name: file.name, bitmap, url: URL.createObjectURL(file) });
      window.scrollTo(0, 0);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setIsLoading(false);
    }
  }

  function close() {
    if (!source) return;
    URL.revokeObjectURL(source.url);
    source.bitmap.close();
    setSource(null);
    setIsUnsaved(false);
    setIsConfirming(false);
    window.scrollTo(0, 0);
  }

  /** Goes back to the landing page, asking first if edits would be lost. */
  function leaveEditor() {
    if (isUnsaved) setIsConfirming(true);
    else close();
  }

  function goHome(event: MouseEvent) {
    // Let the browser handle opening the page in a new tab.
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    // The editor shares its URL with the landing page, so a link can't leave it.
    event.preventDefault();
    if (source) leaveEditor();
    else window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <AppShell
      height={source ? "fill" : "auto"}
      mobileNav={false}
      topNav={
        <TopNav
          className="min-h-14 border-b border-border bg-ink pt-[env(safe-area-inset-top)] pr-[max(1rem,env(safe-area-inset-right))] pb-0 pl-[max(1rem,env(safe-area-inset-left))]"
          heading={
            <Link href="/" onClick={goHome} className="flex min-h-11 items-center">
              Resizer
            </Link>
          }
          endContent={
            source && (
              <Button color="inherit" startIcon={<AddPhotoIcon />} onClick={leaveEditor} sx={{ color: "var(--color-on-dark)", minHeight: 44 }}>
                New image
              </Button>
            )
          }
        />
      }
    >
      {source ? (
        <>
          <Editor source={source} onUnsavedChange={setIsUnsaved} />
          <DiscardDialog isOpen={isConfirming} onKeep={() => setIsConfirming(false)} onDiscard={close} />
        </>
      ) : (
        <div className="mx-auto max-w-2xl px-4 py-12">
          <ImageUploader onSelect={(file) => open(() => file)} isLoading={isLoading} error={error} />
        </div>
      )}
    </AppShell>
  );
}
