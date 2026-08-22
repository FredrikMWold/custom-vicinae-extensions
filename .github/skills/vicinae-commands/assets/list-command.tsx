// @ts-nocheck -- Standalone template; remove after copying into an extension.
import { Action, ActionPanel, Icon, List } from "@vicinae/api";
import { useCachedPromise } from "@raycast/utils";

type ExampleItem = {
  id: string;
  title: string;
  subtitle?: string;
  url: string;
};

async function loadItems(): Promise<ExampleItem[]> {
  return [];
}

export default function Command() {
  const {
    data: items = [],
    isLoading,
    revalidate,
  } = useCachedPromise(loadItems, [], {
    initialData: [],
    keepPreviousData: true,
    failureToastOptions: {
      title: "Could not load items",
    },
  });

  return (
    <List isLoading={isLoading} searchBarPlaceholder="Search items...">
      {!isLoading && items.length === 0 ? (
        <List.EmptyView
          icon={Icon.Document}
          title="No Items"
          description="No items were returned"
          actions={
            <ActionPanel>
              <Action
                title="Refresh"
                icon={Icon.ArrowClockwise}
                onAction={revalidate}
              />
            </ActionPanel>
          }
        />
      ) : null}

      {items.map((item) => (
        <List.Item
          key={item.id}
          id={item.id}
          icon={Icon.Document}
          title={item.title}
          subtitle={item.subtitle}
          actions={
            <ActionPanel>
              <Action.OpenInBrowser title="Open Item" url={item.url} />
              <Action.CopyToClipboard title="Copy URL" content={item.url} />
              <Action
                title="Refresh"
                icon={Icon.ArrowClockwise}
                onAction={revalidate}
              />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}
