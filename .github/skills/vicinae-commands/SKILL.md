---
name: vicinae-commands
description: 'Create, update, debug, or review Vicinae extension commands written in React and TypeScript. Use when working with command manifests, package.json command entries, @vicinae/api components, ActionPanel actions, preferences, LocalStorage or Cache, @raycast/utils hooks, remote data fetching, vici build errors, or Vicinae extension UX.'
argument-hint: 'Describe the Vicinae command or behavior to implement'
---

# Vicinae Commands

Build complete Vicinae commands that follow the extension's existing patterns and use native launcher UI rather than browser UI.

## Primary References

- [Vicinae extension documentation](https://docs.vicinae.com/extensions/introduction)
- [Vicinae API package](https://www.npmjs.com/package/@vicinae/api)
- [Raycast Utilities documentation](https://developers.raycast.com/utilities/getting-started)
- [Raycast Utilities React hooks](https://developers.raycast.com/utilities/react-hooks)

Consult the installed package declarations and versions in the target extension before relying on current online examples. Vicinae follows much of the Raycast API, but compatibility is not guaranteed for every API or utility.

## Workflow

### 1. Locate the Owning Extension

1. Read the extension's `package.json`, `tsconfig.json`, and the nearest existing command.
2. Identify the command entry in `package.json` and its matching `src/<command-name>.tsx` entrypoint.
3. Follow local naming, formatting, provider, API-client, hook, and error-handling patterns.
4. Keep edits inside the owning extension unless shared behavior genuinely belongs elsewhere.

### 2. Define the Command Contract

Add or update the `commands` entry in `package.json` with:

- `name`: stable camelCase identifier matching the source filename exactly.
- `title`: concise user-facing command name.
- `subtitle` and `description`: explain the task without repeating the title.
- `mode`: use `view` for interactive React UI; use `no-view` only for a supported background action.
- `keywords`: include the domain object, common synonyms, and service name.
- Arguments or preferences only when the command needs user-supplied configuration.

Create `src/<name>.tsx` with a default-exported React component. Treat a manifest-entrypoint mismatch as a build-breaking defect.

For a new list-based command, start from [the list command template](./assets/list-command.tsx) and [the command manifest template](./assets/command-manifest.json). Copy them into the owning extension, remove the template's `@ts-nocheck` directive, then replace the example names, data type, loader, actions, icons, and user-facing text. Remove unused dependencies rather than preserving template code that the command does not need.

### 3. Choose the Correct Library

Use `@vicinae/api` for launcher capabilities and native UI:

- `List`, `Grid`, `Detail`, and `Form` for command views.
- `ActionPanel` and `Action` for item and form actions.
- `Icon`, `Color`, and metadata components for presentation.
- `LocalStorage` for durable user-owned values and small serialized records.
- `Cache` for disposable fetched or computed data that may be regenerated.
- `getPreferenceValues` for declared extension preferences.
- `showToast`, `Toast`, `confirmAlert`, and navigation/window APIs for feedback and command flow.

Use `@raycast/utils` when an existing helper cleanly replaces common asynchronous plumbing:

- `useFetch` for HTTP fetching with loading, error, caching, pagination, and revalidation behavior.
- `usePromise` or `useCachedPromise` for asynchronous functions.
- `useLocalStorage` for reactive persistent state when it is compatible with the installed Vicinae API and package versions.
- `useForm` for form state and validation when it fits the command.
- `useExec` for subprocess execution.
- Utility functions such as failure toasts, progress icons, or favicon helpers when supported.

Do not install or introduce `@raycast/api`. Vicinae commands import launcher APIs from `@vicinae/api`; `@raycast/utils` is only the companion utility layer. Check existing dependencies before adding packages, and preserve an established React Query or custom-hook data layer when replacing it would create unnecessary churn.

### 4. Implement Native Command UX

1. Render the usable command experience immediately; do not create a landing page.
2. Give lists a useful search placeholder and stable item keys.
3. Put the primary action first in every `ActionPanel` so Enter performs the expected operation.
4. Reuse an extracted item or action component when the same domain object appears in multiple commands.
5. Use native action variants such as `OpenInBrowser`, `CopyToClipboard`, `Push`, and `SubmitForm` where available.
6. Add icons and conventional shortcuts to secondary actions when the installed API supports them.
7. Show loading, empty, error, and signed-out states where applicable.
8. Keep action state current after mutations by updating React state, revalidating the data source, or applying an optimistic update with rollback.

### 5. Fetch and Persist Data Deliberately

For remote data:

1. Prefer the extension's existing authenticated client and hooks.
2. Include every input that changes the result in the cache key or hook arguments.
3. Disable queries until required input is valid.
4. Preserve prior data during search or pagination only when it improves continuity.
5. Surface actionable failures with a toast or empty/error view; do not silently convert every failure to an empty result.
6. Debounce free-text remote searches when appropriate.

For local data:

1. Use a namespaced, stable storage key.
2. Serialize structured values with `JSON.stringify` and validate the parsed shape before use.
3. Treat missing or malformed stored data as an empty/default value instead of crashing the command.
4. Deduplicate records by a stable service identifier, not display text.
5. Keep add/remove actions synchronized across every command that displays the object.
6. Store only the fields needed to render and execute actions, unless retaining a complete serializable API object is intentional.

### 6. Validate the Smallest Relevant Slice

After the first substantive edit, run the narrowest executable check available:

1. Run the extension build, normally `npm run build`, to validate the manifest, entrypoint, API compatibility, and TypeScript.
2. Run `npm run lint` when defined.
3. Start `npm run dev` for interactive behavior that cannot be established by build and lint alone.
4. Exercise the primary action, secondary actions, loading/error/empty states, and any persistence across command reopen.

Do not fix unrelated failures. Report them separately with the exact command and relevant output.

## Completion Criteria

A Vicinae command is complete when:

- Its manifest name and source entrypoint match.
- It uses APIs available in the extension's installed dependency versions.
- The primary workflow and expected item actions are present.
- Loading, empty, error, and mutation states behave coherently.
- Persistent data survives reopening and malformed data cannot crash the view.
- Existing shared command behavior has not regressed.
- Build and lint pass, or unrelated blockers are clearly reported.