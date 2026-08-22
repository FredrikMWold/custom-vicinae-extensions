import { Action, ActionPanel, List } from "@vicinae/api";

import { FavoriteRepository } from "./hooks/useFavoriteRepositories";

type RepositoryListItemProps = {
  repository: FavoriteRepository;
  isFavorite: boolean;
  onToggleFavorite: () => Promise<void>;
};

export function RepositoryListItem({
  repository,
  isFavorite,
  onToggleFavorite,
}: RepositoryListItemProps) {
  return (
    <List.Item
      id={String(repository.id)}
      title={repository.name}
      subtitle={repository.full_name}
      icon={{
        source: repository.owner?.avatar_url || "",
        fallback: "repo.svg",
      }}
      accessories={[
        { text: `${repository.stargazers_count} ⭐` },
        { text: `${repository.forks_count} 🍴` },
        ...(repository.language ? [{ text: repository.language }] : []),
      ]}
      actions={
        <ActionPanel>
          <Action.OpenInBrowser
            title="Open Repository"
            url={repository.html_url}
          />
          <Action
            title={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
            onAction={onToggleFavorite}
          />
          <Action.CopyToClipboard
            title="Copy URL"
            content={repository.html_url}
            shortcut={{ modifiers: ["ctrl"], key: "c" }}
          />
          <Action.CopyToClipboard
            title="Copy Clone URL (HTTPS)"
            content={repository.html_url + ".git"}
          />
          <Action.CopyToClipboard
            title="Copy Clone URL (SSH)"
            content={repository.git_url}
          />
        </ActionPanel>
      }
    />
  );
}
