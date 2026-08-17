import { showToast, Toast } from "@vicinae/api";
import { readFileSync } from "fs";

import { HYPRLAND_MONITORS_CONFIG_PATH } from "../config";
import { fileExists } from "../utils/path";

export function readHyprlandMonitorsConfig() {
  try {
    const exists = fileExists(HYPRLAND_MONITORS_CONFIG_PATH);
    if (!exists) return "";
    return readFileSync(HYPRLAND_MONITORS_CONFIG_PATH, "utf-8");
  } catch (e) {
    showToast({
      style: Toast.Style.Failure,
      title: "Failed to read Hyprland monitors config",
    });
    return "";
  }
}
