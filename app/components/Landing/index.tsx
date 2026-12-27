import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import LockIcon from "@mui/icons-material/LockOutlined";
import type { ReactNode } from "react";
import { SAMPLES } from "./demo";
import { Examples } from "./Examples";

const STEPS = [
  { title: "Choose an image", text: "Pick a photo from your phone or drop a file from your computer." },
  { title: "Set the size", text: "Tap a shape such as 1:1 or 16:9, or type the exact pixels." },
  { title: "Save it", text: "Download a JPG, PNG or WebP. There is no account and no watermark." },
];

export function LandingSections() {
  return (
    <div className="bg-body py-6">
      <Section title="Three ways to fit" intro="The same picture, turned into a square.">
        <Examples />
      </Section>

      <Section title="How it works">
        <ol className="grid gap-4 sm:grid-cols-3 lg:gap-6">
          {STEPS.map(({ title, text }, index) => (
            <li key={title} className="flex items-center gap-4 rounded-3xl border border-border bg-surface p-5 sm:p-6">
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
        <div className="flex items-center gap-4 rounded-3xl border border-border bg-surface p-5 sm:p-6">
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-on-dark text-ink">
            <LockIcon fontSize="small" />
          </span>
          <Text as="p" type="large" weight="normal" color="secondary">
            Resizer does all its work in your browser. Your images are never uploaded or stored, so nobody else can see
            them.
          </Text>
        </div>
      </Section>

      <footer className="mx-auto max-w-6xl px-4 pt-4 pb-8 sm:px-6">
        <Text as="p" type="supporting" color="secondary">
          Sample photos, resized:{" "}
          {SAMPLES.map(({ name, credit }) => credit && (
            <span key={name} className="mr-3 inline-block">
              <Link type="inherit" color="inherit" hasUnderline href={credit.page}>{name}</Link> by {credit.author} (
              <Link type="inherit" color="inherit" hasUnderline href={credit.licensePage}>{credit.license}</Link>)
            </span>
          ))}
        </Text>
      </footer>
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
