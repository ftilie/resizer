import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import { useState } from "react";

const HEX = /^#[0-9a-f]{6}$/i;

interface ColorPickerProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export function ColorPicker({ label, value, onChange }: ColorPickerProps) {
  const [draft, setDraft] = useState<string | null>(null);

  function edit(text: string) {
    const isComplete = HEX.test(text);
    setDraft(isComplete ? null : text);
    if (isComplete) onChange(text.toLowerCase());
  }

  return (
    <TextField
      label={label}
      size="small"
      value={draft ?? value}
      onChange={(event) => edit(event.target.value)}
      onBlur={() => setDraft(null)}
      error={draft !== null}
      helperText={draft !== null ? "Use a hex color such as #1a2b3c." : undefined}
      slotProps={{
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <input
                type="color"
                aria-label={`${label} color picker`}
                value={value}
                onChange={(event) => edit(event.target.value)}
                className="size-8 cursor-pointer"
              />
            </InputAdornment>
          ),
        },
      }}
    />
  );
}
