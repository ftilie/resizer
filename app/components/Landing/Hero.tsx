import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import LockIcon from "@mui/icons-material/LockOutlined";
import ButtonBase from "@mui/material/ButtonBase";
import Image, { getImageProps } from "next/image";
import { Glow } from "../Glow";
import { ImageUploader } from "../ImageUploader";
import { SAMPLES, type Sample } from "./demo";
import { useFeaturedSample } from "./FeaturedSample";

interface HeroProps {
  onOpen: (getFile: () => File | Promise<File>) => void;
  isLoading: boolean;
  error: string | null;
}

async function loadSample({ src }: { src: string }): Promise<File> {
  const response = await fetch(src).catch(() => null);
  if (!response?.ok) throw new Error("The sample image couldn't be loaded. Choose one of your own instead.");
  return new File([await response.blob()], src.slice(src.lastIndexOf("/") + 1), { type: "image/webp" });
}

const thumbnail = ({ src }: Sample) => getImageProps({ src, alt: "", width: 48, height: 32 }).props.src;

export function Hero({ onOpen, isLoading, error }: HeroProps) {
  /** The sample shown large and in the examples below. Pointing at a thumbnail changes it. */
  const [featured, setFeatured] = useFeaturedSample();

  return (
    <section className="relative overflow-hidden bg-ink">
      {/* Phones don't show the large image, so the glow has the brand color there. */}
      <div aria-hidden="true" className="absolute -top-40 right-0 size-[40rem] rounded-full bg-brand/25 blur-[120px] lg:hidden" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pt-10 pb-14 sm:px-6 lg:grid-cols-2 lg:py-24">
        <div className="flex flex-col gap-6">
          <Heading level={1} type="display-1" weight="bold" textWrap="balance">
            Resize images. <span className="block text-brand-bright">Keep what matters.</span>
          </Heading>
          <Text as="p" type="large" weight="normal" color="secondary">
            Fit any photo to any shape: crop it, show all of it, or let content-aware resizing adjust the empty space.
          </Text>
          <ImageUploader onSelect={(file) => onOpen(() => file)} isLoading={isLoading} error={error} />
          <span className="flex items-center gap-2 text-secondary">
            <LockIcon fontSize="small" />
            <Text color="secondary">Your images never leave your device</Text>
          </span>
          <div role="group" aria-labelledby="samples" className="flex flex-col gap-3">
            <Text id="samples" color="secondary">Or try one of these:</Text>
            {/* Growing by shape gives all thumbnails the same height and fills the row. */}
            <div className="flex gap-2 sm:gap-3">
              {SAMPLES.map((sample) => (
                <ButtonBase
                  key={sample.src}
                  aria-label={`Try the sample photo: ${sample.name}`}
                  onClick={() => onOpen(() => loadSample(sample))}
                  onPointerEnter={() => setFeatured(sample)}
                  onFocus={() => setFeatured(sample)}
                  disabled={isLoading}
                  style={{ flex: `${sample.width / sample.height} 1 0` }}
                  className="overflow-hidden !rounded-lg ring-1 ring-border transition hover:ring-2 hover:ring-on-dark focus-visible:ring-2 focus-visible:ring-on-dark"
                >
                  <Image src={sample.src} width={sample.width} height={sample.height} alt="" sizes="8rem" className="h-auto w-full" />
                </ButtonBase>
              ))}
            </div>
          </div>
        </div>
        <div className="relative hidden aspect-3/2 lg:block">
          {SAMPLES.map((sample) => (
            <div
              key={sample.src}
              aria-hidden={sample !== featured}
              className={`absolute inset-0 flex items-center justify-center transition-opacity duration-500 ${sample === featured ? "" : "opacity-0"}`}
            >
              <Glow src={thumbnail(sample)} />
              <Image
                src={sample.src}
                width={sample.width}
                height={sample.height}
                alt={sample.alt}
                // Phones hide this image, so they only need the smallest version.
                sizes="(min-width: 64rem) 36rem, 1px"
                loading={sample === SAMPLES[0] ? "eager" : "lazy"}
                className="relative max-h-full w-auto rotate-2 rounded-3xl shadow-2xl ring-1 ring-border"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
