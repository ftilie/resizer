import type { OutputFormat } from "../../lib/imageProcessor";
import { LabeledSlider } from "../LabeledSlider";
import { OptionGroup } from "../OptionGroup";

const FORMAT_LABELS: Record<OutputFormat, string> = { "image/jpeg": "JPG", "image/png": "PNG", "image/webp": "WebP" };

interface ExportControlsProps {
  format: OutputFormat;
  onFormatChange: (format: OutputFormat) => void;
  quality: number;
  onQualityChange: (quality: number) => void;
  isDisabled: boolean;
}

export function ExportControls({ format, onFormatChange, quality, onQualityChange, isDisabled }: ExportControlsProps) {
  return (
    <>
      <OptionGroup label="File format" options={FORMAT_LABELS} value={format} onChange={onFormatChange} isDisabled={isDisabled} />
      {format !== "image/png" && (
        <LabeledSlider
          label="Quality"
          help="Lower quality makes a smaller file."
          min={1}
          max={100}
          unit="%"
          value={quality}
          onChange={onQualityChange}
          isDisabled={isDisabled}
        />
      )}
    </>
  );
}
