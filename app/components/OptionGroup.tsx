import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";

interface OptionGroupProps<T extends string> {
  label: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
  isDisabled?: boolean;
  isFullWidth?: boolean;
}

/** A row of buttons where exactly one is selected. */
export function OptionGroup<T extends string>({ label, options, value, onChange, isDisabled, isFullWidth = true }: OptionGroupProps<T>) {
  return (
    <ToggleButtonGroup
      exclusive
      fullWidth={isFullWidth}
      size="small"
      value={value}
      onChange={(_, next: T | null) => next && onChange(next)}
      disabled={isDisabled}
      aria-label={label}
    >
      {(Object.keys(options) as T[]).map((option) => (
        <ToggleButton key={option} value={option} sx={{ whiteSpace: "nowrap" }}>{options[option]}</ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
