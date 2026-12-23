# Woodbrook Content

Private ChatGPT plugin for the public content used by `apps/web`. The portable
package contains a Woodbrook workflow, the hosted website review connection and
the official Sanity OAuth connection. Each editor signs into their own account.
It needs no local process on a phone or web browser.

Select **Woodbrook Content** in ChatGPT, connect Sanity when prompted, then ask
for a specific change. Examples:

- “Show my draft events.”
- “Update the venue of this event to the address I provide and save a draft.”
- “Create a consultation draft from this source URL and checked date.”
- “Delete this selected local information record.”

The workflow inspects deployed schemas, reviews the complete candidate through
the website backend, saves through Sanity, then checks the exact resulting draft.
Publishing is separate. If Sanity skips custom validation, finish publication in
Studio. Deletion unpublishes then discards; partial results are reported.

The review card works in a sandboxed MCP App iframe and requests actions through
chat. The backend review has no write tools. Sanity remains the authority for
editor permissions and mutations. Private issue reports are outside the workflow.

## Preview connection

This package currently uses the temporary review endpoint:

<https://woodbrook-chatgpt-01a2a326.shankill.workers.dev/api/content-editor-mcp>

The website preview displays sourced repository test fixtures and a sample notice.
Backend candidate review uses the real published identity/reference index. It does
not mutate content. The temporary Worker must be refreshed or removed after seven
days. Before regular use, merge and deploy the reviewed backend through the normal
workflow, verify its production endpoint, then update and resave the plugin. Do
not silently substitute an undeployed production endpoint.

## Build and verification

Run `bun run --cwd apps/web test:content-editor` for backend and iframe checks.
`bun run build` checks all repository apps. The real-content static build can fail
when published CMS records are malformed; this does not authorize changing those
records during plugin development. Live editorial CRUD must be verified with
disposable test content after Sanity authentication succeeds.

Package only `plugin.json`, `mcp.json`, `assets/` and `skills/` in one
`woodbrook-content/` directory. Exclude this README, credentials, dependencies and
test results. Create the archive outside the source directory. Use Plugin Creator
to save it privately; account save does not itself verify editor authentication.
