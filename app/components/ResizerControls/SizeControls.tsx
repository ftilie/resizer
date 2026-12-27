import Typography from "@mui/material/Typography";
import { aspectRatio, largestWithin, sizeError, withSide, type AspectId, type Size } from "../../lib/geometry";
import type { ResizeSettings } from "../../lib/settings";
import { AspectRatioSelector } from "../AspectRatioSelector";
import { DimensionField } from "../DimensionField";

interface SizeControlsProps {
  source: Size;
  settings: ResizeSettings;
  onChange: (settings: ResizeSettings) => void;
}

export function SizeControls({ source, settings, onChange }: SizeControlsProps) {
  const { aspect, size } = settings;
  const ratio = aspectRatio(aspect, source);
  const error = sizeError(size);

  function selectAspect(id: AspectId) {
    const next = aspectRatio(id, source);
    onChange({ ...settings, aspect: id, size: next === null ? size : largestWithin(source, next) });
  }

  return (
    <>
      <AspectRatioSelector value={aspect} onChange={selectAspect} source={source} />
      <div className="grid grid-cols-2 gap-3">
        {(["width", "height"] as const).map((side) => (
          <DimensionField
            key={side}
            label={side === "width" ? "Width" : "Height"}
            value={size[side]}
            onChange={(value) => onChange({ ...settings, size: withSide(size, side, value, ratio) })}
            isInvalid={error !== null}
          />
        ))}
      </div>
      {error && <Typography role="alert" variant="body2" color="error">{error}</Typography>}
    </>
  );
}
