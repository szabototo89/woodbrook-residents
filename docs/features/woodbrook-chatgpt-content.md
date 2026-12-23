# Woodbrook content in ChatGPT

Status: In progress

## Job to be done

As a Woodbrook editor, I want to add, edit and delete website content from ChatGPT on my phone or computer using my own Sanity account.

## Visible behavior

- The plugin guides work on updates, projects, events, consultations and local information. Site settings use the existing singleton.
- A review card shows candidate content, backend errors and whether anything has been saved.
- Draft saves and publishing are separate actions. Deletes remove only the chosen record and respect references.
- Field contracts and backend checks use the website schemas, supported categories, date order, provenance, image descriptions, route uniqueness and project references.
- Sanity enforces the connected editor's permissions and deployed schema. No shared editor token is packaged.
- Published changes require the website's normal rebuild. The mobile API uses its existing cache duration.

## Acceptance criteria

- An editor can authenticate through Sanity OAuth from ChatGPT.
- The plugin obtains one unambiguous deployed schema before writing and refuses missing or ambiguous schema validation.
- Invalid candidates cannot proceed through the plugin workflow; corrections are shown by field.
- Valid create and edit requests save drafts; publishing requires the reviewed exact draft revision.
- Referenced projects cannot be deleted; singleton settings cannot be duplicated or deleted.
- A delete reports unpublish and discard outcomes separately when only one succeeds.
- The review card works at desktop and phone widths without horizontal scrolling.
- Live create/edit/delete and publish checks pass in disposable test content before status changes to Available.

The review service has its own production Worker at `https://woodbrook-content.shankill.workers.dev/mcp`. Deploying it does not build the static website or modify Sanity records. The same remote connection serves ChatGPT mobile and web.

## Scope

Only project `ca34quae`, dataset `production`, and the six public website content types are in scope. Private issue reports, accounts, schema administration, dataset changes and automatic production deployment are excluded. The public review endpoint only checks caller-supplied candidate data against published content. Sanity remains the authority for permissions and writes. Workflow preflight does not restrict other authenticated Sanity clients.
