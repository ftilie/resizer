import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import LockIcon from "@mui/icons-material/LockOutlined";
import Button from "@mui/material/Button";
import Image from "next/image";
import { ImageUploader } from "../ImageUploader";
import { DEMO, DEMO_ALT } from "./demo";

interface HeroProps {
  onOpen: (getFile: () => File | Promise<File>) => void;
  isLoading: boolean;
  error: string | null;
}

async function loadSample(): Promise<File> {
  const response = await fetch(DEMO.src).catch(() => null);
  if (!response?.ok) throw new Error("The sample image couldn't be loaded. Choose one of your own instead.");
  return new File([await response.blob()], "sample.webp", { type: "image/webp" });
}

export function Hero({ onOpen, isLoading, error }: HeroProps) {
  return (
    <section className="relative overflow-hidden bg-ink">
      <div aria-hidden="true" className="absolute -top-40 right-0 size-[40rem] rounded-full bg-brand/25 blur-[120px]" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pt-10 pb-14 sm:px-6 lg:grid-cols-2 lg:py-24">
        <div className="flex flex-col gap-6">
          <Heading level={1} type="display-1" weight="bold" textWrap="balance">
            Resize images. <span className="block text-brand-bright">Keep what matters.</span>
          </Heading>
          <Text as="p" type="large" weight="normal" color="secondary">
            Fit any photo to any shape: crop it, show all of it, or let content-aware resizing adjust the empty space.
          </Text>
          <ImageUploader onSelect={(file) => onOpen(() => file)} isLoading={isLoading} error={error} />
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span className="flex items-center gap-2 text-secondary">
              <LockIcon fontSize="small" />
              <Text color="secondary">Your images never leave your device</Text>
            </span>
            <Button variant="outlined" onClick={() => onOpen(loadSample)} disabled={isLoading}>Try a sample image</Button>
          </div>
        </div>
        <Image
          {...DEMO}
          alt={DEMO_ALT}
          preload
          sizes="(min-width: 64rem) 36rem, 100vw"
          className="hidden w-full rotate-2 rounded-3xl shadow-2xl ring-1 ring-border lg:block"
        />
      </div>
    </section>
  );
}
