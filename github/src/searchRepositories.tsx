import { List } from "@vicinae/api";
import { useState } from "react";

import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useDebounce } from "@uidotdev/usehooks";
import { useFavoriteRepositories } from "./hooks/useFavoriteRepositories";
import { persister, queryClient } from "./queryClient";
import { RepositoryListItem } from "./RepositoryListItem";
import { useSearchRepos } from "./hooks/useSearchRepos";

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
  const [searchText, setSearchText] = useState("");
  const debouncedSearchText = useDebounce(searchText, 300);
  const { isFavorite, toggleFavorite } = useFavoriteRepositories();

  const {
    data: repos = [],
    isLoading,
    isFetching,
  } = useSearchRepos(debouncedSearchText, true);

  return (
    <List
      isLoading={isLoading || isFetching}
      searchBarPlaceholder="Search for repositories by name..."
      onSearchTextChange={setSearchText}
      searchText={searchText}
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
