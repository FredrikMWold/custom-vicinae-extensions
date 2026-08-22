import { List } from "@vicinae/api";

import { useFavoriteRepositories } from "./hooks/useFavoriteRepositories";
import { RepositoryListItem } from "./RepositoryListItem";

export default function FavoriteRepositories() {
  const { repositories, isLoading, removeFavorite } = useFavoriteRepositories();

  return (
    <List
      isLoading={isLoading}
      searchBarPlaceholder="Filter favorite repositories by name..."
    >
      {!isLoading && repositories.length === 0 ? (
        <List.EmptyView title="No Favorite Repositories" />
      ) : null}

      {repositories.map((repository) => (
        <RepositoryListItem
          key={repository.id}
          repository={repository}
          isFavorite
          onToggleFavorite={() => removeFavorite(repository)}
        />
      ))}
    </List>
  );
}
