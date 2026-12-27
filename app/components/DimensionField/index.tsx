import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import { useState } from "react";

interface DimensionFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  isInvalid: boolean;
}

/** A pixel size that applies on Enter or blur, not on every keystroke. */
export function DimensionField({ label, value, onChange, isInvalid }: DimensionFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft === null) return;
    setDraft(null);
    const next = Number(draft);
    if (draft.trim() !== "" && Number.isFinite(next) && next !== value) onChange(next);
  }

  return (
    <TextField
      label={label}
      size="small"
      value={draft ?? value}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => event.key === "Enter" && commit()}
      error={isInvalid}
      slotProps={{
        htmlInput: { inputMode: "numeric" },
        input: { endAdornment: <InputAdornment position="end">px</InputAdornment> },
      }}
    />
  );
}
