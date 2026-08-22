import { List } from "@vicinae/api";

import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useFavoriteRepositories } from "./hooks/useFavoriteRepositories";
import { useGetMyRepos } from "./hooks/useGetRepos";
import { persister, queryClient } from "./queryClient";
import { RepositoryListItem } from "./RepositoryListItem";

function Repositories() {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister }}
    >
      <Command />
    </PersistQueryClientProvider>
  );
}

function Command() {
  const { data: repos = [], isLoading, isFetching } = useGetMyRepos();
  const { isFavorite, toggleFavorite } = useFavoriteRepositories();

  return (
    <List
      isLoading={isLoading || isFetching}
      searchBarPlaceholder="Filter repositories by name..."
    >
      {repos.map((repo) => (
        <RepositoryListItem
          key={repo.id}
          repository={repo}
          isFavorite={isFavorite(repo)}
          onToggleFavorite={() => toggleFavorite(repo)}
        />
      ))}
    </List>
  );
}

export default Repositories;
