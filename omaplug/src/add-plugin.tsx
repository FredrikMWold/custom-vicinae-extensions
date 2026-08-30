import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
	Action,
	ActionPanel,
	Alert,
	confirmAlert,
	Form,
	Icon,
	showToast,
	Toast,
} from "@vicinae/api";
import { useState } from "react";

const execFileAsync = promisify(execFile);

async function installPlugin(repository: string) {
	try {
		const { stdout, stderr } = await execFileAsync(
			"omarchy",
			["plugin", "add", repository, "--yes"],
			{
				timeout: 180_000,
				maxBuffer: 1024 * 1024,
				env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
			},
		);
		return `${stdout}${stderr}`.trim();
	} catch (error) {
		const result = error as Error & { stderr?: string; stdout?: string };
		throw new Error(
			result.stderr?.trim() || result.stdout?.trim() || result.message,
		);
	}
}

export default function AddPlugin() {
	const [repository, setRepository] = useState("");
	const [isInstalling, setIsInstalling] = useState(false);

	async function install() {
		const value = repository.trim();
		if (
			!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+(?:\.git)?$/.test(value) &&
			!/^git@github\.com:[\w.-]+\/[\w.-]+(?:\.git)?$/.test(value)
		) {
			await showToast({
				style: Toast.Style.Failure,
				title: "Enter a valid GitHub repository URL",
			});
			return;
		}

		const confirmed = await confirmAlert({
			title: "Install this plugin?",
			message:
				"Omarchy plugins run unsandboxed inside the shell. Review the repository before enabling it.",
			primaryAction: { title: "Install", style: Alert.ActionStyle.Destructive },
		});
		if (!confirmed) return;

		setIsInstalling(true);
		try {
			await installPlugin(value);
			setRepository("");
			await showToast({
				style: Toast.Style.Success,
				title: "Plugin installed",
				message: "Review it before enabling.",
			});
		} catch (error) {
			await showToast({
				style: Toast.Style.Failure,
				title: "Installation failed",
				message: String(error),
			});
		} finally {
			setIsInstalling(false);
		}
	}

	return (
		<Form
			isLoading={isInstalling}
			actions={
				<ActionPanel>
					<Action.SubmitForm
						title="Add Plugin"
						icon={Icon.Download}
						onSubmit={install}
					/>
				</ActionPanel>
			}
		>
			<Form.Description
				title="Security"
				text="Plugins execute unsandboxed code inside omarchy-shell. Install only repositories you trust."
			/>
			<Form.TextField
				id="repository"
				title="GitHub Repository"
				placeholder="https://github.com/owner/plugin"
				value={repository}
				onChange={setRepository}
			/>
		</Form>
	);
}
