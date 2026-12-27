import Alert from "@mui/material/Alert";
import LinearProgress from "@mui/material/LinearProgress";
import Typography from "@mui/material/Typography";
import { motion } from "motion/react";
import { useState } from "react";
import type { Size } from "../../lib/geometry";
import type { SourceImage } from "../../lib/settings";
import type { useResizer } from "../../lib/useResizer";
import { OptionGroup } from "../OptionGroup";

const VIEWS = { result: "Result", original: "Original" };

interface PreviewCanvasProps {
  source: SourceImage;
  size: Size;
  resizer: ReturnType<typeof useResizer>;
  className?: string;
}

export function PreviewCanvas({ source, size, resizer, className = "" }: PreviewCanvasProps) {
  const [view, setView] = useState<keyof typeof VIEWS>("result");
  const isOriginal = view === "original";
  const shown = isOriginal ? source.bitmap : size;
  const url = isOriginal ? source.url : resizer.previewUrl;
  const isBusy = resizer.isUpdating || resizer.isRenderingFull;

  return (
    <section aria-label="Preview" className={`relative flex flex-col gap-2 bg-body p-3 wide:gap-3 wide:p-6 ${className}`}>
      {isBusy && (
        <LinearProgress
          aria-label="Resizing"
          className="!absolute inset-x-0 top-0"
          variant={resizer.progress === null ? "indeterminate" : "determinate"}
          value={(resizer.progress ?? 0) * 100}
        />
      )}
      <div className="flex items-center justify-between gap-3">
        <OptionGroup label="Preview image" options={VIEWS} value={view} onChange={setView} isFullWidth={false} />
        <Typography variant="body2" color="textSecondary" sx={{ textAlign: "end" }}>
          {shown.width} × {shown.height} px
          {!isOriginal && resizer.isDraft && <span className="block text-xs">Low-resolution preview</span>}
        </Typography>
      </div>
      {resizer.error && <Alert severity="error">{resizer.error}</Alert>}
      <div className="flex min-h-0 flex-1 items-center justify-center">
        {url && (
          // The image is a local blob, which next/image can't optimize.
          // Drafts are smaller than the result, so the box takes the final shape.
          <motion.img
            key={view}
            initial={{ opacity: 0 }}
            animate={{ opacity: isBusy && !isOriginal ? 0.6 : 1 }}
            src={url}
            alt={isOriginal ? "Original image" : "Resized image"}
            width={shown.width}
            height={shown.height}
            className="max-h-full max-w-full object-contain"
          />
        )}
      </div>
    </section>
  );
}
