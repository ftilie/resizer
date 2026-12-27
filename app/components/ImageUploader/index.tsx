import AddPhotoIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import Alert from "@mui/material/Alert";
import CircularProgress from "@mui/material/CircularProgress";
import { useState, type DragEvent } from "react";

interface ImageUploaderProps {
  onSelect: (file: File) => void;
  isLoading: boolean;
  error: string | null;
}

/** One large target: tap or click anywhere on it, or drop a file. */
export function ImageUploader({ onSelect, isLoading, error }: ImageUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);

  function drop(event: DragEvent) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files[0];
    if (file && !isLoading) onSelect(file);
  }

  return (
    <div className="flex flex-col gap-3">
      <label
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={drop}
        className={`flex min-h-48 cursor-pointer flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed p-6 transition-colors focus-within:border-on-dark hover:border-on-dark/40 hover:bg-on-dark/10 ${isDragging ? "border-brand-bright bg-on-dark/10" : "border-on-dark/20 bg-on-dark/5"}`}
      >
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={isLoading}
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Clearing it lets the same file be chosen again.
            event.target.value = "";
            if (file) onSelect(file);
          }}
        />
        <span className="flex min-h-14 items-center gap-3 rounded-full whitespace-nowrap bg-linear-to-b from-brand to-brand-deep px-6 text-lg sm:px-8 font-semibold text-on-dark shadow-[0_8px_32px_-8px_var(--brand-red)]">
          {isLoading ? <CircularProgress size={24} color="inherit" /> : <AddPhotoIcon />}
          Choose an image
        </span>
        <span className="text-secondary pointer-coarse:hidden">or drop it here</span>
      </label>
      {error && <Alert severity="error">{error}</Alert>}
    </div>
  );
}
