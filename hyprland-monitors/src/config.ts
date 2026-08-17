import { resolveAbsolutePath } from "./utils/path";

export const HYPRLAND_MONITORS_CONFIG_PATH = resolveAbsolutePath(
  "~/.config/hypr/monitors.lua",
);

export const POSITIONS = [
  {
    value: "0x0",
    label: "Primary",
  },
  {
    value: "auto-left",
    label: "Left",
  },
  {
    value: "auto-right",
    label: "Right",
  },
  {
    value: "auto-up",
    label: "Above",
  },
  {
    value: "auto-down",
    label: "Below",
  },
];

export const TRANSFORMS = [
  {
    value: 0,
    label: "Normal",
  },
  {
    value: 1,
    label: "90°",
  },
  {
    value: 2,
    label: "180°",
  },
];

export const SCALES = [1, 1.33, 1.6, 2];
