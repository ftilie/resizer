"use client";

import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import Image from "next/image";
import type { ReactNode } from "react";
import { SAMPLES, type Sample } from "./demo";
import { useFeaturedSample } from "./FeaturedSample";

const SIZES = "(min-width: 40rem) 22rem, 100vw";

/** The three fits, applied to the sample chosen in the hero. */
export function Examples() {
  return (
    <div className="grid gap-4 sm:grid-cols-3 lg:gap-6">
      <Example title="Crop" text="Fills the frame and cuts off the edges.">
        {({ src, width, height, alt }) => (
          <Image src={src} width={width} height={height} alt={`${alt}, with the edges cut off`} sizes={SIZES} className="size-full object-cover" />
        )}
      </Example>
      <Example title="Show all" text="Keeps the whole image over a blurred copy or a color.">
        {({ src, width, height, alt }) => (
          <>
            <Image src={src} width={width} height={height} alt="" sizes={SIZES} className="absolute size-full scale-125 object-cover blur-xl" />
            <Image src={src} width={width} height={height} alt={`${alt}, whole, over a blurred copy`} sizes={SIZES} className="relative size-full object-contain" />
          </>
        )}
      </Example>
      <Example title="Content-aware" text="Removes or adds empty space and keeps the subjects.">
        {({ carvedSrc, alt }) => (
          <Image src={carvedSrc} width={1200} height={1200} alt={`${alt}, with less empty space`} sizes={SIZES} className="size-full" />
        )}
      </Example>
    </div>
  );
}

function Example({ title, text, children }: { title: string; text: string; children: (sample: Sample) => ReactNode }) {
  const [featured] = useFeaturedSample();
  return (
    <figure className="m-0 rounded-3xl border border-border bg-surface p-3">
      <div className="relative aspect-square overflow-hidden rounded-2xl">
        {/* Hidden samples are ready to fade in, except on phones, where nothing can be pointed at. */}
        {SAMPLES.map((sample) => (
          <div
            key={sample.src}
            aria-hidden={sample !== featured}
            className={`absolute inset-0 overflow-hidden transition-opacity duration-500 ${sample === featured ? "" : "opacity-0 max-lg:hidden"}`}
          >
            {children(sample)}
          </div>
        ))}
      </div>
      <figcaption className="px-2 pt-4 pb-2">
        <Heading level={3}>{title}</Heading>
        <Text as="p" color="secondary">{text}</Text>
      </figcaption>
    </figure>
  );
}
