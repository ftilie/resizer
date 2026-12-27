import Slider from "@mui/material/Slider";
import Typography from "@mui/material/Typography";
import { useState } from "react";

interface LabeledSliderProps {
  label: string;
  help?: string;
  min?: number;
  max: number;
  unit?: string;
  value: number;
  /** Called when the thumb is released, since each change re-renders the image. */
  onChange: (value: number) => void;
  isDisabled?: boolean;
}

export function LabeledSlider({ label, help, min = 0, max, unit = "", value, onChange, isDisabled }: LabeledSliderProps) {
  const [draft, setDraft] = useState<number | null>(null);
  const shown = draft ?? value;

  return (
    <div>
      <div className="flex justify-between">
        <Typography variant="body2">{label}</Typography>
        <Typography variant="body2">{shown}{unit}</Typography>
      </div>
      {/* The thumb sticks out of the track, so keep it inside the scroll area. */}
      <div className="px-2">
        <Slider
          size="small"
          aria-label={label}
          min={min}
          max={max}
          value={shown}
          onChange={(_, next) => setDraft(next as number)}
          onChangeCommitted={(_, next) => {
            setDraft(null);
            onChange(next as number);
          }}
          disabled={isDisabled}
        />
      </div>
      {help && <Typography variant="caption" color="textSecondary" component="p">{help}</Typography>}
    </div>
  );
}
