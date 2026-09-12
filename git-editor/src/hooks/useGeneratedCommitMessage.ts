import { showToast, Toast } from "@vicinae/api";
import { useEffect, useState } from "react";
import { generateCommitMessage } from "../utils/generateCommitMessage";

const pendingMessages = new Map<string, Promise<string>>();

export const useGeneratedCommitMessage = (
	gitFile: string | undefined,
	enabled: boolean,
) => {
	const [generatedMessage, setGeneratedMessage] = useState("");
	const [isGenerating, setIsGenerating] = useState(enabled);

	useEffect(() => {
		if (!gitFile || !enabled) {
			setIsGenerating(false);
			return;
		}

		let active = true;
		let request = pendingMessages.get(gitFile);
		if (!request) {
			request = generateCommitMessage(gitFile);
			pendingMessages.set(gitFile, request);
			void request.then(
				() => pendingMessages.delete(gitFile),
				() => pendingMessages.delete(gitFile),
			);
		}

		setIsGenerating(true);
		void request
			.then((message) => {
				if (active) setGeneratedMessage(message);
			})
			.catch((error) => {
				if (!active) return;
				showToast({
					style: Toast.Style.Failure,
					title: "Could not generate commit message",
					message: error instanceof Error ? error.message : String(error),
				});
			})
			.finally(() => {
				if (active) setIsGenerating(false);
			});

		return () => {
			active = false;
		};
	}, [enabled, gitFile]);

	return { generatedMessage, isGenerating };
};
