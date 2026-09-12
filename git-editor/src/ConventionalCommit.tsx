import {
	Form,
	ActionPanel,
	Action,
	closeMainWindow,
	useNavigation,
} from "@vicinae/api";
import { useState, useEffect } from "react";
import { open, writeFile } from "fs/promises";
import { SimpleCommit } from "./SimpleCommit";

export const ConventionalCommit = ({
	gitFile,
	suggestedMessage = "",
	isGenerating = false,
}: ConventionalCommitProps) => {
	const [commitMessage, setcommitMessage] = useState("");
	const [commitType, setcommitType] = useState("");
	const [commitScope, setCommitScope] = useState("");
	const [breakingChange, setbreakingChange] = useState(false);
	const [commitMessageError, setCommitMessageError] = useState<
		string | undefined
	>();
	const [commitTypeError, setCommitTypeError] = useState<string | undefined>();
	const { push } = useNavigation();

	useEffect(() => {
		if (!suggestedMessage || commitMessage || commitType) return;
		const parsed = parseConventionalCommit(suggestedMessage);
		setcommitType(parsed.type);
		setCommitScope(parsed.scope);
		setbreakingChange(parsed.breaking);
		setcommitMessage(parsed.message);
	}, [suggestedMessage]);

	useEffect(() => {
		return () => {
			open(gitFile).then((file) => {
				file.close();
			});
		};
	}, []);

	return (
		<Form
			isLoading={isGenerating}
			actions={
				<ActionPanel>
					<Action
						title="Commit"
						onAction={async () => {
							if (!commitType) {
								setCommitTypeError("Commit type is required");
							}
							if (!commitMessage) {
								setCommitMessageError("Commit message is required");
							}
							if (!commitType || !commitMessage) return;
							const scope = commitScope ? `(${commitScope})` : "";
							const breaking = breakingChange ? "!" : "";
							const fullCommitMessage = `${commitType}${scope}${breaking}: ${commitMessage}`;
							await writeFile(gitFile, fullCommitMessage);
							await closeMainWindow();
						}}
					/>
					<Action
						title="Swap to simple commit"
						onAction={() => {
							push(
								<SimpleCommit
									gitFile={gitFile}
									suggestedMessage={suggestedMessage}
								/>,
							);
						}}
					/>
				</ActionPanel>
			}
		>
			<Form.Dropdown
				id="commit-type"
				title="Type"
				value={commitType}
				onChange={setcommitType}
				error={commitTypeError}
			>
				<Form.Dropdown.Item
					value="feat"
					title="feat: Introduces a new feature"
				/>
				<Form.Dropdown.Item value="fix" title="fix: Patches a bug" />
				<Form.Dropdown.Item
					value="docs"
					title="docs: Documentation changes only"
				/>
				<Form.Dropdown.Item
					value="style"
					title="style: Formatting and style changes"
				/>
				<Form.Dropdown.Item
					value="refactor"
					title="refactor: Restructures existing code"
				/>
				<Form.Dropdown.Item value="perf" title="perf: Improves performance" />
				<Form.Dropdown.Item value="test" title="test: Adds or updates tests" />
				<Form.Dropdown.Item
					value="build"
					title="build: Changes the build system or dependencies"
				/>
				<Form.Dropdown.Item
					value="ci"
					title="ci: Changes to CI configuration files and scripts"
				/>
				<Form.Dropdown.Item
					value="chore"
					title="chore: Other maintenance changes"
				/>
				<Form.Dropdown.Item value="revert" title="revert: Reverts a change" />
				<Form.Dropdown.Item value="wip" title="wip: Work in progress" />
			</Form.Dropdown>
			<Form.TextField
				id="commit-scope"
				title="Scope (optional)"
				value={commitScope}
				onChange={setCommitScope}
			/>
			<Form.Checkbox
				id="breaking-change"
				title="Breaking Change"
				value={breakingChange}
				onChange={setbreakingChange}
			/>
			<Form.TextArea
				title="Commit message"
				value={commitMessage}
				onChange={setcommitMessage}
				id="commit-message"
				error={commitMessageError}
			/>
		</Form>
	);
};

type ConventionalCommitProps = {
	gitFile: string;
	suggestedMessage?: string;
	isGenerating?: boolean;
};

const parseConventionalCommit = (message: string) => {
	const match = message.match(/^([a-z]+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/s);
	if (!match) {
		return { type: "chore", scope: "", breaking: false, message };
	}

	return {
		type: match[1],
		scope: match[2] ?? "",
		breaking: Boolean(match[3]),
		message: match[4].trim(),
	};
};
