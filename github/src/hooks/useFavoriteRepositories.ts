import { showToast, Toast } from "@vicinae/api";
import { useLocalStorage } from "@raycast/utils";
import { z } from "zod";

const FAVORITE_REPOSITORIES_KEY = "github.favoriteRepositories";

const favoriteRepositorySchema = z.object({
  id: z.number(),
  name: z.string(),
  full_name: z.string(),
  html_url: z.string(),
  git_url: z.string(),
  owner: z.object({ avatar_url: z.string() }).nullable(),
  stargazers_count: z.number(),
  forks_count: z.number(),
  language: z.string().nullable(),
});

const favoriteRepositoriesSchema = z.array(favoriteRepositorySchema);

export type FavoriteRepository = z.infer<typeof favoriteRepositorySchema>;

export function useFavoriteRepositories() {
  const { value, setValue, isLoading } = useLocalStorage<FavoriteRepository[]>(
    FAVORITE_REPOSITORIES_KEY,
    [],
  );
  const repositories = favoriteRepositoriesSchema.catch([]).parse(value);

  async function addFavorite(repository: FavoriteRepository) {
    const favorite = favoriteRepositorySchema.parse(repository);
    const nextRepositories = [
      favorite,
      ...repositories.filter((candidate) => candidate.id !== favorite.id),
    ];

    await setValue(nextRepositories);
    await showToast({
      style: Toast.Style.Success,
      title: "Added to favorite repositories",
      message: favorite.full_name,
    });
  }

  async function removeFavorite(repository: FavoriteRepository) {
    const nextRepositories = repositories.filter(
      (candidate) => candidate.id !== repository.id,
    );

    await setValue(nextRepositories);
    await showToast({
      style: Toast.Style.Success,
      title: "Removed from favorite repositories",
      message: repository.full_name,
    });
  }

  async function toggleFavorite(repository: FavoriteRepository) {
    if (repositories.some((candidate) => candidate.id === repository.id)) {
      await removeFavorite(repository);
    } else {
      await addFavorite(repository);
    }
  }

  return {
    repositories,
    isLoading,
    addFavorite,
    removeFavorite,
    toggleFavorite,
    isFavorite: (repository: FavoriteRepository) =>
      repositories.some((candidate) => candidate.id === repository.id),
  };
}
