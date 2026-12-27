import DownloadIcon from "@mui/icons-material/Download";
import ShareIcon from "@mui/icons-material/IosShare";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { formatBytes, formatDuration } from "../../lib/format";
import { canShareFiles } from "../../lib/imageProcessor";
import type { useResizer } from "../../lib/useResizer";

interface DownloadBarProps {
  resizer: ReturnType<typeof useResizer>;
  isDisabled: boolean;
  onDownload: () => void;
  onShare: (file: Blob) => void;
}

/** Always visible, so the result is one tap away. */
export function DownloadBar({ resizer, isDisabled, onDownload, onShare }: DownloadBarProps) {
  const [canShare] = useState(canShareFiles);
  const { file, isDraft, isRenderingFull, fullEstimate, progress } = resizer;

  return (
    <div className="shrink-0 bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] wide:border-t wide:border-r wide:border-border wide:px-6">
      <div className="flex gap-3">
        {isRenderingFull ? (
          <Button fullWidth variant="outlined" size="large" onClick={resizer.cancelFull}>
            Cancel ({Math.round((progress ?? 0) * 100)}%)
          </Button>
        ) : (
          <Button
            fullWidth
            variant="contained"
            size="large"
            startIcon={<DownloadIcon />}
            onClick={onDownload}
            disabled={isDisabled || (!file && !isDraft)}
          >
            {isDraft ? "Render and download" : "Download"}
          </Button>
        )}
        {canShare && file && (
          <Button variant="outlined" size="large" startIcon={<ShareIcon />} onClick={() => onShare(file)}>Share</Button>
        )}
      </div>
      <Typography variant="caption" color="textSecondary" component="p" aria-live="polite" sx={{ mt: 0.5, minHeight: "1.66em", textAlign: "center" }}>
        {file && `File size: ${formatBytes(file.size)}`}
        {isDraft && !isRenderingFull && `The full-size render takes ${formatDuration(fullEstimate)}.`}
      </Typography>
    </div>
  );
}
