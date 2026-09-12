import { getPreferenceValues } from "@vicinae/api";
import { ConventionalCommit } from "./ConventionalCommit";
import { GitEditorSetup } from "./GitEditorSetup";
import { SimpleCommit } from "./SimpleCommit";
import { useCommitMessage } from "./hooks/useCommitMessage";
import { useGeneratedCommitMessage } from "./hooks/useGeneratedCommitMessage";
import { useGitEditorConfigured } from "./hooks/useGitEditorConfig";

export default function GitCommit(props: GitCommitProps) {
	const gitFile = props?.arguments?.gitFile;
	const { commitMessage } = useCommitMessage(gitFile);
	const isConfigured = useGitEditorConfigured();
	const { generatedMessage, isGenerating } = useGeneratedCommitMessage(
		gitFile,
		Boolean(gitFile && isConfigured && !commitMessage),
	);

	if (!gitFile || !isConfigured)
		return <GitEditorSetup gitFile={gitFile} isConfigured={isConfigured} />;

	if (commitType === "conventional" && !commitMessage) {
		return (
			<ConventionalCommit
				gitFile={gitFile}
				suggestedMessage={generatedMessage}
				isGenerating={isGenerating}
			/>
		);
	}
	return (
		<SimpleCommit
			gitFile={gitFile}
			suggestedMessage={generatedMessage}
			isGenerating={isGenerating}
		/>
	);
}

type GitCommitProps = {
	arguments: {
		gitFile?: string;
	};
};

const { commitType } = getPreferenceValues<{
	commitType: "simple" | "conventional";
}>();
