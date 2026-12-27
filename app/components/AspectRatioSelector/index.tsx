import TuneIcon from "@mui/icons-material/Tune";
import ToggleButton from "@mui/material/ToggleButton";
import { ASPECT_IDS, aspectRatio, type AspectId, type Size } from "../../lib/geometry";

const LABELS: Partial<Record<AspectId, string>> = { original: "Original", custom: "Custom" };
const ICON_SIDE = 18;

interface AspectRatioSelectorProps {
  value: AspectId;
  onChange: (value: AspectId) => void;
  source: Size;
}

export function AspectRatioSelector({ value, onChange, source }: AspectRatioSelectorProps) {
  return (
    // "Original" is double width, so twelve cells fill 6x2 or 4x3 exactly.
    <div role="group" aria-label="Aspect ratio" className="grid grid-cols-6 gap-1.5 wide:grid-cols-4 wide:gap-2">
      {ASPECT_IDS.map((id) => (
        <ToggleButton
          key={id}
          value={id}
          selected={id === value}
          onChange={() => onChange(id)}
          className={id === "original" ? "col-span-2" : ""}
          sx={{ flexDirection: "column", gap: 0.5, height: 52, padding: 0, fontSize: "0.75rem", lineHeight: 1.2 }}
        >
          {id === "custom" ? <TuneIcon sx={{ fontSize: 18 }} /> : <ShapeIcon ratio={aspectRatio(id, source)!} />}
          {LABELS[id] ?? id}
        </ToggleButton>
      ))}
    </div>
  );
}

function ShapeIcon({ ratio }: { ratio: number }) {
  // Very long images would otherwise shrink to a line.
  const shape = Math.min(3, Math.max(1 / 3, ratio));
  return (
    <span aria-hidden="true" className="flex h-[18px] items-center">
      <span
        className="rounded-[3px] border-2 border-current"
        style={{ width: ICON_SIDE * Math.min(1, shape), height: ICON_SIDE / Math.max(1, shape) }}
      />
    </span>
  );
}
