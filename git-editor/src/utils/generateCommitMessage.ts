import { execFile } from "child_process";
import { readFile } from "fs/promises";
import { basename, dirname, join, resolve } from "path";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export const generateCommitMessage = async (gitFile: string) => {
	const repositoryPath = await getRepositoryPath(gitFile);
	const [{ stdout: branchOutput }, { stdout: stagedChanges }] =
		await Promise.all([
			execFileAsync("git", ["-C", repositoryPath, "branch", "--show-current"]),
			execFileAsync("git", [
				"-C",
				repositoryPath,
				"diff",
				"--cached",
				"--no-ext-diff",
				"--no-color",
			]),
		]);

	const branch = branchOutput.trim() || "detached HEAD";
	const prompt = `Write one concise Conventional Commit message for the staged changes below.

Current branch: ${branch}

Staged changes:
${stagedChanges.trim() || "(no staged diff; infer the intent from the branch name)"}

Return only the commit message, with no markdown, quotes, explanation, or alternatives.
Use the format type(scope)!: description, where scope and ! are optional.
Use a standard lowercase type such as feat, fix, docs, style, refactor, perf, test, build, ci, chore, or revert.
Keep the first line at most 72 characters, use the imperative mood, and mention a branch issue identifier when useful.
Do not use tools or modify files.`;

	const { stdout } = await execFileAsync(
		"copilot",
		[
			"--prompt",
			prompt,
			"--model",
			"gpt-5.4-mini",
			"--effort",
			"low",
			"--silent",
			"--no-color",
			"--no-custom-instructions",
			"--disable-builtin-mcps",
			"--available-tools=",
		],
		{
			cwd: repositoryPath,
			maxBuffer: 10 * 1024 * 1024,
		},
	);

	const message = stdout
		.trim()
		.replace(/^```(?:text)?\s*/i, "")
		.replace(/\s*```$/, "")
		.trim();

	if (!message) throw new Error("Copilot returned an empty commit message");
	return message;
};

const getRepositoryPath = async (gitFile: string) => {
	const gitDirectory = dirname(resolve(gitFile));
	let candidatePath = dirname(gitDirectory);

	if (basename(gitDirectory) !== ".git") {
		try {
			const worktreeGitFile = (
				await readFile(join(gitDirectory, "gitdir"), "utf-8")
			).trim();
			candidatePath = dirname(resolve(gitDirectory, worktreeGitFile));
		} catch {
			// Let Git report a useful error for nonstandard repository layouts.
		}
	}

	const { stdout } = await execFileAsync("git", [
		"-C",
		candidatePath,
		"rev-parse",
		"--show-toplevel",
	]);
	return stdout.trim();
};
