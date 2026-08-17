import { writeFileSync } from "fs";
import { readHyprlandMonitorsConfig } from "./hyprlandConfig";
import { Monitor } from "../hyprland-monitors";
import { HYPRLAND_MONITORS_CONFIG_PATH } from "../config";
import { showToast, Toast } from "@vicinae/api";
import { execSync } from "child_process";

const VICINAE_MANAGED_SUFFIX = " -- Managed by Vicinae Hyprland Monitors";

export const setMonitorPersistRule = (monitor: Monitor) => {
  const config = readHyprlandMonitorsConfig();
  const lines = config.split("\n");
  const outputProperty = `output = ${toLuaString(monitor.name)}`;
  const newRule = buildMonitorPersistRule(monitor);

  let found = false;
  const updatedLines = lines.map((line) => {
    if (line.endsWith(VICINAE_MANAGED_SUFFIX) && line.includes(outputProperty)) {
      found = true;
      return newRule;
    }
    return line;
  });

  if (!found) updatedLines.push(newRule);

  try {
    writeFileSync(
      HYPRLAND_MONITORS_CONFIG_PATH,
      updatedLines.join("\n"),
      "utf-8",
    );
    showToast({
      style: Toast.Style.Success,
      title: "Monitor updated and saved",
    });
  } catch (e) {
    console.log(e);
    showToast({
      style: Toast.Style.Failure,
      title: "Failed to save monitor",
    });
  }
};

export const setMonitorRule = (monitor: Monitor) => {
  const rule = buildMonitorRule(monitor);
  console.log(`hyprctl keyword monitor "${rule}"`);
  try {
    execSync(`hyprctl keyword monitor "${rule}"`);
    showToast({
      style: Toast.Style.Success,
      title: "Monitor updated",
    });
  } catch (e) {
    console.log(e);
    showToast({
      style: Toast.Style.Failure,
      title: "Failed to update monitor",
    });
  }
};

export const getMonitors = () => {
  try {
    const hyprctlOutput = JSON.parse(
      execSync("hyprctl -j monitors").toString(),
    ) as HyprctlMonitorsOutput[];

    const config = readHyprlandMonitorsConfig();

    return hyprctlOutput.map((monitor) => {
      const position = getMonitorPosition(monitor.name, config);
      return {
        id: monitor.id,
        description: monitor.description,
        name: monitor.name,
        width: monitor.width,
        height: monitor.height,
        focused: monitor.focused,
        scale: monitor.scale,
        position: position || "auto",
        transform: monitor.transform,
        refreshRate: monitor.refreshRate,
        mode: `${monitor.width}x${
          monitor.height
        }@${monitor.refreshRate.toFixed(2)}Hz`,
        availableModes: monitor.availableModes.reduce((acc, mode) => {
          if (acc.includes(mode)) return acc;
          return [...acc, mode];
        }, [] as string[]),
      };
    });
  } catch (e) {
    console.log(e);
    showToast({
      style: Toast.Style.Failure,
      title: "Failed to fetch monitors",
    });
    return [];
  }
};

export function getMonitorPosition(monitorId: string, config: string) {
  const outputProperty = `output = ${toLuaString(monitorId)}`;
  const line = config
    .split("\n")
    .reverse()
    .find(
      (line) =>
        line.trimStart().startsWith("hl.monitor(") &&
        line.includes(outputProperty),
    );
  if (!line) return undefined;
  return line.match(/\bposition\s*=\s*"([^"]+)"/)?.[1];
}

export const buildMonitorPersistRule = (monitor: Monitor) => {
  return `hl.monitor({ output = ${toLuaString(monitor.name)}, mode = ${toLuaString(
    `${monitor.width}x${monitor.height}@${monitor.refreshRate}`,
  )}, position = ${toLuaString(monitor.position ?? "auto")}, scale = ${
    monitor.scale
  }, transform = ${monitor.transform} })${VICINAE_MANAGED_SUFFIX}`;
};

export const buildMonitorRule = (monitor: Monitor) => {
  return `${monitor.name}, ${monitor.width}x${
    monitor.height
  }@${monitor.refreshRate}, ${monitor.position ?? "auto"}, ${
    monitor.scale
  }, transform, ${monitor.transform}`;
};

const toLuaString = (value: string) => {
  return `"${value
    .replaceAll("\\", "\\\\")
    .replaceAll('"', '\\"')
    .replaceAll("\n", "\\n")
    .replaceAll("\r", "\\r")}"`;
};

type HyprctlMonitorsOutput = {
  id: number;
  description: string;
  name: string;
  width: number;
  height: number;
  transform: number;
  scale: number;
  focused: boolean;
  refreshRate: number;
  availableModes: string[];
};
