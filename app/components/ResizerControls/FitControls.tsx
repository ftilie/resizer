import Typography from "@mui/material/Typography";
import type { Backdrop, FitMode, ResizeSettings } from "../../lib/settings";
import { ColorPicker } from "../ColorPicker";
import { LabeledSlider } from "../LabeledSlider";
import { OptionGroup } from "../OptionGroup";

const FIT_MODES: Record<FitMode, string> = { crop: "Crop", pad: "Show all" };

const FIT_HELP: Record<FitMode, string> = {
  crop: "Fills the frame and cuts off the edges.",
  pad: "Keeps the whole image and fills the space around it.",
};

const BACKDROPS: Record<Backdrop, string> = { blur: "Blurred image", color: "Color" };

interface FitControlsProps {
  settings: ResizeSettings;
  onChange: (settings: ResizeSettings) => void;
}

export function FitControls({ settings, onChange }: FitControlsProps) {
  const { fit, backdrop, blur, background } = settings;
  const update = (changes: Partial<ResizeSettings>) => onChange({ ...settings, ...changes });

  return (
    <>
      <div className="flex flex-col gap-2">
        <OptionGroup label="Fit" options={FIT_MODES} value={fit} onChange={(value) => update({ fit: value })} />
        <Typography variant="body2" color="textSecondary">{FIT_HELP[fit]}</Typography>
      </div>
      {fit === "pad" && (
        <>
          <OptionGroup label="Background" options={BACKDROPS} value={backdrop} onChange={(value) => update({ backdrop: value })} />
          {backdrop === "blur" ? (
            <LabeledSlider label="Blur" min={1} max={100} value={blur} onChange={(value) => update({ blur: value })} />
          ) : (
            <ColorPicker label="Background color" value={background} onChange={(value) => update({ background: value })} />
          )}
        </>
      )}
    </>
  );
}
