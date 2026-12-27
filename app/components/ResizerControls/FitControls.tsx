import FormControlLabel from "@mui/material/FormControlLabel";
import Switch from "@mui/material/Switch";
import Typography from "@mui/material/Typography";
import type { CarveOptions } from "../../lib/caireIntegration";
import { carveMethod, type CarveMethod, type Size } from "../../lib/geometry";
import type { Backdrop, FitMode, ResizeSettings } from "../../lib/settings";
import { ColorPicker } from "../ColorPicker";
import { LabeledSlider } from "../LabeledSlider";
import { OptionGroup } from "../OptionGroup";

const FIT_MODES: Record<FitMode, string> = { crop: "Crop", pad: "Show all", carve: "Content-aware" };

const FIT_HELP: Record<Exclude<FitMode, "carve">, string> = {
  crop: "Fills the frame and cuts off the edges.",
  pad: "Keeps the whole image and fills the space around it.",
};

const BACKDROPS: Record<Backdrop, string> = { blur: "Blurred image", color: "Color" };

const CARVE_METHODS: Record<CarveMethod, string> = { remove: "Remove space", add: "Add space" };

const CARVE_METHOD_HELP: Record<CarveMethod, string> = {
  remove: "Takes out the calm areas, then crops if that's not enough.",
  add: "Extends the calm areas. Large additions can look smeared.",
};

interface FitControlsProps {
  source: Size;
  settings: ResizeSettings;
  onChange: (settings: ResizeSettings) => void;
}

export function FitControls({ source, settings, onChange }: FitControlsProps) {
  const { fit, backdrop, blur, background, carve } = settings;
  const method = carveMethod(settings.carveMethod, source, settings.size);
  const update = (changes: Partial<ResizeSettings>) => onChange({ ...settings, ...changes });
  const updateCarve = (changes: Partial<CarveOptions>) => update({ carve: { ...carve, ...changes } });

  return (
    <>
      <div className="flex flex-col gap-2">
        <OptionGroup label="Fit" options={FIT_MODES} value={fit} onChange={(value) => update({ fit: value })} />
        {fit !== "carve" && <Typography variant="body2" color="textSecondary">{FIT_HELP[fit]}</Typography>}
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
      {fit === "carve" && (
        <>
          <div className="flex flex-col gap-2">
            <OptionGroup label="Method" options={CARVE_METHODS} value={method} onChange={(value) => update({ carveMethod: value })} />
            <Typography variant="body2" color="textSecondary">{CARVE_METHOD_HELP[method]}</Typography>
          </div>
          <FormControlLabel
            control={<Switch checked={carve.protectSubjects} onChange={(_, protectSubjects) => updateCarve({ protectSubjects })} />}
            label="Protect subjects"
          />
          <LabeledSlider
            label="Detail margin"
            help="Keeps more space around detailed areas."
            max={20}
            value={carve.blurRadius}
            onChange={(blurRadius) => updateCarve({ blurRadius })}
          />
          <LabeledSlider
            label="Edge threshold"
            help="Higher values treat faint edges as background."
            max={50}
            value={carve.sobelThreshold}
            onChange={(sobelThreshold) => updateCarve({ sobelThreshold })}
          />
        </>
      )}
    </>
  );
}
