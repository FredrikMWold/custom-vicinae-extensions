import { spawn } from "node:child_process";
import { stat } from "node:fs/promises";
import { homedir } from "node:os";
import { extname, join, parse } from "node:path";
import {
  Action,
  ActionPanel,
  Form,
  Icon,
  showToast,
  Toast,
} from "@vicinae/api";
import { useState } from "react";

type FormValues = {
  input: string[];
  quality: GifQuality;
};

const GIF_PRESETS = {
  low: { title: "Low", height: 1080, fps: 10, suffix: "1080p-10fps" },
  medium: {
    title: "Medium",
    height: 1440,
    fps: 20,
    suffix: "1440p-20fps",
  },
  high: { title: "High", height: 2160, fps: 30, suffix: "4k-30fps" },
} as const;
type GifQuality = keyof typeof GIF_PRESETS;

const VIDEOS_DIRECTORY = join(homedir(), "Videos");

export default function Mp4ToGif() {
  const [input, setInput] = useState<string[]>([VIDEOS_DIRECTORY]);
  const [quality, setQuality] = useState<GifQuality>("medium");
  const [inputError, setInputError] = useState<string>();
  const [isLoading, setIsLoading] = useState(false);
  const [output, setOutput] = useState<string>();

  function handleInputChange(paths: string[]) {
    setInput(paths);
    setOutput(undefined);
    setInputError(undefined);
  }

  async function handleSubmit(values: FormValues) {
    const inputPath = values.input[0];
    const preset = GIF_PRESETS[values.quality];

    if (!inputPath) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Choose an MP4 file",
      });
      return;
    }

    const pathError = await getPathError(inputPath);
    setInputError(pathError);
    if (pathError) return;

    if (extname(inputPath).toLowerCase() !== ".mp4") {
      await showToast({
        style: Toast.Style.Failure,
        title: "The selected file must be an MP4",
      });
      return;
    }

    try {
      const parsedInput = parse(inputPath);
      const outputPath = join(
        parsedInput.dir,
        `${parsedInput.name}-${preset.suffix}.gif`,
      );
      const toast = await showToast({
        style: Toast.Style.Animated,
        title: "Transcoding MP4 to GIF",
        message: parsedInput.base,
      });

      setIsLoading(true);
      setOutput(undefined);
      await runFfmpeg(inputPath, outputPath, preset);
      setOutput(outputPath);
      toast.style = Toast.Style.Success;
      toast.title = "GIF created";
      toast.message = outputPath;
    } catch (error) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Could not create GIF",
        message: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Form
      isLoading={isLoading}
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Transcode to GIF"
            icon={Icon.FilmStrip}
            shortcut={{ modifiers: ["ctrl"], key: "enter" }}
            onSubmit={handleSubmit}
          />
          {output && (
            <Action.ShowInFinder
              title="Show GIF in File Browser"
              path={output}
            />
          )}
        </ActionPanel>
      }
    >
      <Form.FilePicker
        id="input"
        title="MP4 File"
        allowMultipleSelection={false}
        canChooseDirectories={false}
        canChooseFiles
        error={inputError}
        value={input}
        onChange={handleInputChange}
      />
      <Form.Dropdown
        id="quality"
        title="Quality"
        value={quality}
        onChange={(value) => setQuality(value as GifQuality)}
      >
        {Object.entries(GIF_PRESETS).map(([value, preset]) => (
          <Form.Dropdown.Item
            key={value}
            value={value}
            title={`${preset.title} (${preset.height}p, ${preset.fps} fps)`}
          />
        ))}
      </Form.Dropdown>
      <Form.Description
        title="Output"
        text={
          output ??
          `Saved beside the source as <filename>-${GIF_PRESETS[quality].suffix}.gif.`
        }
      />
    </Form>
  );
}

async function getPathError(path: string) {
  try {
    const pathStat = await stat(path);
    if (pathStat.isDirectory()) return "Select an MP4 file, not a folder.";
    if (!pathStat.isFile()) return "The selected path is not a regular file.";
  } catch {
    return "The selected path could not be read.";
  }
}

function runFfmpeg(
  inputPath: string,
  outputPath: string,
  preset: (typeof GIF_PRESETS)[GifQuality],
) {
  return new Promise<void>((resolve, reject) => {
    const gifFilter = `fps=${preset.fps},scale=-2:${preset.height}:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`;
    const ffmpeg = spawn(
      "ffmpeg",
      ["-y", "-i", inputPath, "-vf", gifFilter, outputPath],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
    let stderr = "";

    ffmpeg.stderr.setEncoding("utf8");
    ffmpeg.stderr.on("data", (chunk: string) => {
      stderr = `${stderr}${chunk}`.slice(-4000);
    });
    ffmpeg.on("error", (error) => {
      reject(
        error.message.includes("ENOENT")
          ? new Error("FFmpeg is not installed or is not available on PATH")
          : error,
      );
    });
    ffmpeg.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      const detail = stderr.trim().split("\n").at(-1);
      reject(new Error(detail || `FFmpeg exited with code ${code}`));
    });
  });
}