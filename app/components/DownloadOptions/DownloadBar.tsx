import DownloadIcon from "@mui/icons-material/Download";
import ShareIcon from "@mui/icons-material/IosShare";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { formatBytes } from "../../lib/format";
import { canShareFiles } from "../../lib/imageProcessor";

interface DownloadBarProps {
  /** Null until the result matches the current settings. */
  file: Blob | null;
  onDownload: (file: Blob) => void;
  onShare: (file: Blob) => void;
}

/** Always visible, so the result is one tap away. */
export function DownloadBar({ file, onDownload, onShare }: DownloadBarProps) {
  const [canShare] = useState(canShareFiles);

  return (
    <div className="shrink-0 bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] wide:border-t wide:border-r wide:border-border wide:px-6">
      <div className="flex gap-3">
        <Button
          fullWidth
          variant="contained"
          size="large"
          startIcon={<DownloadIcon />}
          onClick={() => file && onDownload(file)}
          disabled={!file}
        >
          Download
        </Button>
        {canShare && file && (
          <Button variant="outlined" size="large" startIcon={<ShareIcon />} onClick={() => onShare(file)}>Share</Button>
        )}
      </div>
      <Typography variant="caption" color="textSecondary" component="p" aria-live="polite" sx={{ mt: 0.5, minHeight: "1.66em", textAlign: "center" }}>
        {file && `File size: ${formatBytes(file.size)}`}
      </Typography>
    </div>
  );
}
