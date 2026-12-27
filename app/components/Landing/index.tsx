import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import Image from "next/image";
import type { ReactNode } from "react";
import { DEMO, DEMO_ALT, DEMO_CARVED } from "./demo";

const STEPS = [
  { title: "Choose an image", text: "Pick a photo from your phone or drop a file from your computer." },
  { title: "Set the size", text: "Tap a shape such as 1:1 or 16:9, or type the exact pixels." },
  { title: "Save it", text: "Download a JPG, PNG or WebP. There is no account and no watermark." },
];

const SQUARE_SIZES = "(min-width: 40rem) 22rem, 100vw";

export function LandingSections() {
  return (
    <div className="bg-body py-6">
      <Section title="Three ways to fit" intro="The same wide picture, turned into a square.">
        <div className="grid gap-4 sm:grid-cols-3 lg:gap-6">
          <Example title="Crop" text="Fills the frame and cuts off the edges.">
            <Image {...DEMO} alt={`${DEMO_ALT}, with the sides cut off`} sizes={SQUARE_SIZES} className="size-full object-cover" />
          </Example>
          <Example title="Show all" text="Keeps the whole image over a blurred copy or a color.">
            <Image {...DEMO} alt="" sizes={SQUARE_SIZES} className="absolute size-full scale-125 object-cover blur-xl" />
            <Image {...DEMO} alt={`${DEMO_ALT}, complete, over a blurred background`} sizes={SQUARE_SIZES} className="relative size-full object-contain" />
          </Example>
          <Example title="Content-aware" text="Removes or adds empty space and keeps the subjects.">
            <Image {...DEMO_CARVED} alt={`${DEMO_ALT}, moved closer together`} sizes={SQUARE_SIZES} className="size-full" />
          </Example>
        </div>
      </Section>

      <Section title="How it works">
        <ol className="grid gap-4 sm:grid-cols-3 lg:gap-6">
          {STEPS.map(({ title, text }, index) => (
            <li key={title} className="flex gap-4 rounded-3xl border border-border bg-surface p-5 sm:flex-col sm:p-6">
              <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-on-dark font-bold text-ink">
                {index + 1}
              </span>
              <div>
                <Heading level={3}>{title}</Heading>
                <Text as="p" color="secondary">{text}</Text>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Private by design">
        <div className="max-w-2xl">
          <Text as="p" type="large" weight="normal" color="secondary">
          Resizer does all its work in your browser. Your images are never uploaded or stored, so nobody else can see
          them.
        </Text>
        </div>
      </Section>
    </div>
  );
}

function Section({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
      <Heading level={2} type="display-3" weight="bold">{title}</Heading>
      {intro && <Text as="p" type="large" weight="normal" color="secondary">{intro}</Text>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Example({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <figure className="m-0 rounded-3xl border border-border bg-surface p-3">
      <div className="relative aspect-square overflow-hidden rounded-2xl">{children}</div>
      <figcaption className="px-2 pt-4 pb-2">
        <Heading level={3}>{title}</Heading>
        <Text as="p" color="secondary">{text}</Text>
      </figcaption>
    </figure>
  );
}
