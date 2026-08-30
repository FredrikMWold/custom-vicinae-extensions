import { execFile } from "node:child_process";
import { constants } from "node:fs";
import { access, lstat, readdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import {
	Action,
	ActionPanel,
	Alert,
	Color,
	confirmAlert,
	Icon,
	List,
	showToast,
	Toast,
} from "@vicinae/api";
import { useEffect, useState } from "react";

const execFileAsync = promisify(execFile);
const userPluginsDirectory = join(homedir(), ".config/omarchy/plugins");
const systemPluginsDirectory = "/usr/share/omarchy/shell/plugins";
const shellConfigPath = join(homedir(), ".config/omarchy/shell.json");
const marketplaceUrl = "https://omarchyplugins.com";

type PluginScope = "all" | "third-party" | "omarchy";
type UpdateState =
	| "unchecked"
	| "checking"
	| "current"
	| "update"
	| "local"
	| "modified"
	| "error";

type Manifest = {
	id?: string;
	name?: string;
	version?: string;
	author?: string;
	description?: string;
	kinds?: string[];
};

type Plugin = {
	id: string;
	name: string;
	version: string;
	author: string;
	description: string;
	kinds: string[];
	directory: string;
	firstParty: boolean;
	enabled: boolean;
	linked: boolean;
	repository?: string;
};

type ShellConfig = {
	bar?: { layout?: Record<string, unknown[]> };
	plugins?: { enabled?: string[]; disabled?: string[] };
	enabledPlugins?: string[];
	disabledPlugins?: string[];
};

async function exists(path: string) {
	try {
		await access(path, constants.R_OK);
		return true;
	} catch {
		return false;
	}
}

async function run(command: string, args: string[], timeout = 30_000) {
	try {
		const { stdout, stderr } = await execFileAsync(command, args, {
			timeout,
			maxBuffer: 1024 * 1024,
			env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
		});
		return `${stdout}${stderr}`.trim();
	} catch (error) {
		const result = error as Error & { stderr?: string; stdout?: string };
		throw new Error(
			result.stderr?.trim() || result.stdout?.trim() || result.message,
		);
	}
}

function idsFromLayout(config: ShellConfig) {
	const ids = new Set<string>();
	for (const entries of Object.values(config.bar?.layout ?? {})) {
		if (!Array.isArray(entries)) continue;
		for (const entry of entries) {
			if (typeof entry === "string") ids.add(entry);
			else if (
				entry &&
				typeof entry === "object" &&
				"id" in entry &&
				typeof entry.id === "string"
			)
				ids.add(entry.id);
		}
	}
	return ids;
}

async function readShellConfig(): Promise<ShellConfig> {
	try {
		return JSON.parse(await readFile(shellConfigPath, "utf8")) as ShellConfig;
	} catch {
		return {};
	}
}

async function readPluginDirectory(directory: string, firstParty: boolean) {
	const plugins: Plugin[] = [];
	if (!(await exists(directory))) return plugins;

	for (const folder of await readdir(directory)) {
		const pluginDirectory = join(directory, folder);
		const manifestPath = join(pluginDirectory, "manifest.json");
		if (!(await exists(manifestPath))) continue;

		try {
			const manifest = JSON.parse(
				await readFile(manifestPath, "utf8"),
			) as Manifest;
			const stats = await lstat(pluginDirectory);
			plugins.push({
				id: manifest.id || folder,
				name: manifest.name || manifest.id || folder,
				version: manifest.version || "unknown",
				author: manifest.author || "",
				description: manifest.description || "No description",
				kinds: Array.isArray(manifest.kinds) ? manifest.kinds : [],
				directory: pluginDirectory,
				firstParty,
				enabled: false,
				linked: stats.isSymbolicLink(),
			});
		} catch {}
	}

	return plugins;
}

async function repositoryFor(plugin: Plugin) {
	try {
		return await run(
			"git",
			["-C", plugin.directory, "remote", "get-url", "origin"],
			5_000,
		);
	} catch {
		return undefined;
	}
}

async function loadPlugins(): Promise<Plugin[]> {
	const [config, systemPlugins, userPlugins] = await Promise.all([
		readShellConfig(),
		readPluginDirectory(systemPluginsDirectory, true),
		readPluginDirectory(userPluginsDirectory, false),
	]);
	const plugins = new Map(systemPlugins.map((plugin) => [plugin.id, plugin]));
	for (const plugin of userPlugins) plugins.set(plugin.id, plugin);

	const inBar = idsFromLayout(config);
	const enabled = new Set([
		...(config.plugins?.enabled ?? []),
		...(config.enabledPlugins ?? []),
	]);
	const disabled = new Set([
		...(config.plugins?.disabled ?? []),
		...(config.disabledPlugins ?? []),
	]);
	const result = await Promise.all(
		[...plugins.values()].map(async (plugin) => ({
			...plugin,
			enabled:
				inBar.has(plugin.id) ||
				enabled.has(plugin.id) ||
				(plugin.firstParty &&
					!plugin.kinds.includes("bar-widget") &&
					!disabled.has(plugin.id)),
			repository: plugin.firstParty ? undefined : await repositoryFor(plugin),
		})),
	);
	return result.sort((left, right) => {
		if (left.firstParty !== right.firstParty) return left.firstParty ? 1 : -1;
		return left.name.localeCompare(right.name);
	});
}

async function checkUpdate(plugin: Plugin): Promise<UpdateState> {
	if (
		plugin.firstParty ||
		plugin.linked ||
		!plugin.repository ||
		!(await exists(join(plugin.directory, ".git")))
	)
		return "local";
	try {
		const changes = await run("git", [
			"-C",
			plugin.directory,
			"status",
			"--porcelain",
			"--untracked-files=normal",
		]);
		if (changes) return "modified";
		const head = await run("git", [
			"-C",
			plugin.directory,
			"rev-parse",
			"HEAD",
		]);
		await run(
			"git",
			["-C", plugin.directory, "fetch", "--quiet", "origin", "HEAD"],
			15_000,
		);
		const remote = await run("git", [
			"-C",
			plugin.directory,
			"rev-parse",
			"FETCH_HEAD",
		]);
		if (head === remote) return "current";
		try {
			await run("git", [
				"-C",
				plugin.directory,
				"merge-base",
				"--is-ancestor",
				head,
				remote,
			]);
			return "update";
		} catch {
			return "modified";
		}
	} catch {
		return "error";
	}
}

function statusAccessory(plugin: Plugin, updateState: UpdateState) {
	if (updateState === "update")
		return { value: "Update available", color: Color.Orange };
	if (updateState === "checking")
		return { value: "Checking", color: Color.Blue };
	if (updateState === "modified")
		return { value: "Local changes", color: Color.Yellow };
	if (updateState === "error")
		return { value: "Check failed", color: Color.Red };
	return {
		value: plugin.enabled ? "Enabled" : "Disabled",
		color: plugin.enabled ? Color.Green : Color.SecondaryText,
	};
}

function repositoryUrl(repository?: string) {
	if (!repository) return undefined;
	const sshMatch = repository.match(/^git@github\.com:(.+?)(?:\.git)?$/);
	if (sshMatch) return `https://github.com/${sshMatch[1]}`;
	return repository.replace(/\.git$/, "");
}

export default function ManagePlugins() {
	const [plugins, setPlugins] = useState<Plugin[]>([]);
	const [scope, setScope] = useState<PluginScope>("third-party");
	const [updates, setUpdates] = useState<Record<string, UpdateState>>({});
	const [isLoading, setIsLoading] = useState(true);

	async function refresh() {
		setIsLoading(true);
		try {
			setPlugins(await loadPlugins());
		} catch (error) {
			await showToast({
				style: Toast.Style.Failure,
				title: "Could not load plugins",
				message: String(error),
			});
		} finally {
			setIsLoading(false);
		}
	}

	useEffect(() => {
		void refresh();
	}, []);

	async function mutate(title: string, args: string[]) {
		await showToast({ style: Toast.Style.Animated, title });
		try {
			await run("omarchy", ["plugin", ...args], 180_000);
			await refresh();
			await showToast({
				style: Toast.Style.Success,
				title: `${title} complete`,
			});
		} catch (error) {
			await showToast({
				style: Toast.Style.Failure,
				title: `${title} failed`,
				message: String(error),
			});
		}
	}

	async function checkAllUpdates() {
		const candidates = plugins.filter((plugin) => !plugin.firstParty);
		setUpdates((current) =>
			Object.fromEntries(
				candidates.map((plugin) => [
					plugin.id,
					current[plugin.id] === "update" ? "update" : "checking",
				]),
			),
		);
		const checked = await Promise.all(
			candidates.map(
				async (plugin) => [plugin.id, await checkUpdate(plugin)] as const,
			),
		);
		setUpdates(Object.fromEntries(checked));
		const count = checked.filter(([, state]) => state === "update").length;
		await showToast({
			style: Toast.Style.Success,
			title: count
				? `${count} update${count === 1 ? "" : "s"} available`
				: "All plugins are current",
		});
	}

	async function remove(plugin: Plugin) {
		const confirmed = await confirmAlert({
			title: `Remove ${plugin.name}?`,
			message: "The plugin will be deleted from your Omarchy configuration.",
			primaryAction: { title: "Remove", style: Alert.ActionStyle.Destructive },
		});
		if (confirmed)
			await mutate("Remove plugin", ["remove", plugin.id, "--yes"]);
	}

	async function updateAll() {
		const pluginIds = Object.entries(updates)
			.filter(([, state]) => state === "update")
			.map(([pluginId]) => pluginId);
		if (pluginIds.length === 0) return;

		await showToast({
			style: Toast.Style.Animated,
			title: `Updating ${pluginIds.length} plugins`,
		});
		let failed = 0;
		for (const pluginId of pluginIds) {
			try {
				await run("omarchy", ["plugin", "update", pluginId, "--yes"], 180_000);
			} catch {
				failed += 1;
			}
		}
		await refresh();
		setUpdates({});
		await showToast({
			style: failed ? Toast.Style.Failure : Toast.Style.Success,
			title: failed
				? `${failed} plugin update${failed === 1 ? "" : "s"} failed`
				: "All plugins updated",
		});
	}

	async function restartShell() {
		const confirmed = await confirmAlert({
			title: "Restart the Omarchy shell?",
			message: "The shell will briefly close while all plugins reload.",
			primaryAction: { title: "Restart" },
		});
		if (!confirmed) return;
		await showToast({
			style: Toast.Style.Animated,
			title: "Restarting Omarchy shell",
		});
		try {
			await run("omarchy", ["restart", "shell"]);
			await showToast({
				style: Toast.Style.Success,
				title: "Omarchy shell restarted",
			});
		} catch (error) {
			await showToast({
				style: Toast.Style.Failure,
				title: "Shell restart failed",
				message: String(error),
			});
		}
	}

	const visiblePlugins = plugins.filter((plugin) => {
		if (scope === "third-party") return !plugin.firstParty;
		if (scope === "omarchy") return plugin.firstParty;
		return true;
	});
	const thirdParty = visiblePlugins.filter((plugin) => !plugin.firstParty);
	const firstParty = visiblePlugins.filter((plugin) => plugin.firstParty);

	function renderPlugin(plugin: Plugin) {
		const state = updates[plugin.id] ?? "unchecked";
		const sourceUrl = repositoryUrl(plugin.repository);
		const canDisable = !plugin.kinds.includes("bar");
		return (
			<List.Item
				key={plugin.id}
				title={plugin.name}
				subtitle={plugin.description}
				keywords={[plugin.id, plugin.author, ...plugin.kinds]}
				icon={{
					source: plugin.enabled ? Icon.CheckCircle : Icon.Circle,
					tintColor: plugin.enabled ? Color.Green : Color.SecondaryText,
				}}
				accessories={[
					{ text: statusAccessory(plugin, state) },
					{ text: plugin.version === "unknown" ? "" : `v${plugin.version}` },
				]}
				actions={
					<ActionPanel>
						<Action
							title={
								plugin.enabled
									? canDisable
										? "Disable Plugin"
										: "Active Bar"
									: "Enable Plugin"
							}
							icon={plugin.enabled ? Icon.Circle : Icon.CheckCircle}
							onAction={() => {
								if (plugin.enabled && !canDisable) {
									void showToast({
										style: Toast.Style.Failure,
										title: "Active bars cannot be disabled here",
									});
									return;
								}
								void mutate(
									plugin.enabled ? "Disable plugin" : "Enable plugin",
									[plugin.enabled ? "disable" : "enable", plugin.id],
								);
							}}
						/>
						{state === "update" ? (
							<Action
								title="Update Plugin"
								icon={Icon.Download}
								onAction={() =>
									void mutate("Update plugin", ["update", plugin.id, "--yes"])
								}
							/>
						) : null}
						<Action
							title="Check All Updates"
							icon={Icon.RotateClockwise}
							onAction={() => void checkAllUpdates()}
						/>
						<ActionPanel.Section>
							{sourceUrl ? (
								<Action.OpenInBrowser
									title="Open Source Repository"
									url={sourceUrl}
								/>
							) : null}
							{!plugin.firstParty ? (
								<Action.OpenInBrowser
									title="View in Marketplace"
									url={`${marketplaceUrl}/plugin.html?id=${encodeURIComponent(plugin.id)}`}
								/>
							) : null}
							<Action.CopyToClipboard
								title="Copy Plugin ID"
								content={plugin.id}
							/>
						</ActionPanel.Section>
						{!plugin.firstParty ? (
							<ActionPanel.Section>
								<Action
									title="Remove Plugin"
									icon={Icon.Trash}
									style={Action.Style.Destructive}
									onAction={() => void remove(plugin)}
								/>
							</ActionPanel.Section>
						) : null}
					</ActionPanel>
				}
			/>
		);
	}

	return (
		<List
			isLoading={isLoading}
			searchBarPlaceholder="Search plugins by name, ID, author, or kind"
			searchBarAccessory={
				<List.Dropdown
					tooltip="Plugin scope"
					value={scope}
					onChange={(value) => setScope(value as PluginScope)}
				>
					<List.Dropdown.Item title="All Plugins" value="all" />
					<List.Dropdown.Item title="Third-Party" value="third-party" />
					<List.Dropdown.Item title="Omarchy" value="omarchy" />
				</List.Dropdown>
			}
			actions={
				<ActionPanel>
					<Action
						title="Refresh Plugins"
						icon={Icon.RotateClockwise}
						onAction={() => void refresh()}
					/>
					<Action
						title="Check All Updates"
						icon={Icon.Download}
						onAction={() => void checkAllUpdates()}
					/>
					{Object.values(updates).some((state) => state === "update") ? (
						<Action
							title="Update All Plugins"
							icon={Icon.Download}
							onAction={() => void updateAll()}
						/>
					) : null}
					<Action.OpenInBrowser
						title="Open Plugin Marketplace"
						url={marketplaceUrl}
					/>
					<Action
						title="Restart Omarchy Shell"
						icon={Icon.RotateClockwise}
						onAction={() => void restartShell()}
					/>
				</ActionPanel>
			}
		>
			{thirdParty.length ? (
				<List.Section title="Third-Party" subtitle={`${thirdParty.length}`}>
					{thirdParty.map(renderPlugin)}
				</List.Section>
			) : null}
			{firstParty.length ? (
				<List.Section title="Omarchy" subtitle={`${firstParty.length}`}>
					{firstParty.map(renderPlugin)}
				</List.Section>
			) : null}
			{!isLoading && visiblePlugins.length === 0 ? (
				<List.EmptyView
					title="No plugins found"
					description="No installed plugins match this scope."
				/>
			) : null}
		</List>
	);
}
