# Field and delivery notes

The authoritative field contract comes from `get_content_contract`; fetch it
before writes rather than relying on this summary.

| Editor term       | Sanity type   | Website route           |
| ----------------- | ------------- | ----------------------- |
| News or update    | `update`      | `/updates/<slug>`       |
| Project           | `project`     | `/projects/<slug>`      |
| Event             | `event`       | `/events/<slug>`        |
| Consultation      | `survey`      | `/surveys/<slug>`       |
| Local information | `resource`    | `/local-info/<slug>`    |
| Website identity  | `siteSetting` | Shared website settings |

Use Sanity shapes: `slug: {_type: "slug", current: "example"}`, image asset
references, `relatedProject: {_type: "reference", _ref: "published-project-id"}`,
and stable unique `_key` values for `details` and `collectionDates` array items.
The website's normalized `documentId`, `imagePath`, `relatedProjectId` and numeric
array `id` fields are read models, not Sanity write fields. Do not send them as
document content. System metadata may be supplied for review but is not returned
as writable fields. Use `_id` and `_rev` only in the Sanity tool's documented
identity and revision parameters.

Dates use real ISO calendar dates (`YYYY-MM-DD`). Event instants and feature
expiry include a timezone (`2027-01-16T10:00:00Z`). End dates cannot precede start
dates. Required copy must be nonempty. Source URLs must be full HTTP or HTTPS
URLs. Image assets need meaningful alternative text. Never use an asset ID that
was not returned by Sanity. Do not change published slugs without explaining
that existing links will break.

Backend review loads only the published ID, slug and project-reference index.
It checks candidate fields with website-derived schemas, and routes and references
with the same identity validator as public reads. Malformed copy can be repaired
or deleted without treating incomplete content as valid for creation. It cannot certify
all unrelated unpublished drafts or lock routes against a concurrent editor.
Use Sanity validation and revision guards as well. If the published index is
unavailable or its remaining routes or references conflict, review fails closed.
Resolve the reported problem rather than skipping validation.

Sanity MCP performs server-side schema checks for supported deployed rules.
Custom validation can be skipped by that service. The plugin refuses publication
when validation reports incomplete checks; the draft can be finished in Studio.

The content review endpoint requires no credentials because it has no mutation
tools and accepts only public-type candidate data. Do not put credentials,
private issue reports or other confidential data into its arguments. The Sanity
connection authenticates separately with each editor's OAuth permissions.

Sources, reviewed 23 December 2026:

- https://www.sanity.io/docs/ai/mcp-server
- https://www.sanity.io/docs/content-lake/http-auth
- Repository: `apps/web/src/features/content/contentSchemas.ts`, `contentSource.ts`,
  `sanityQueries.ts` and `apps/sanity-studio/schemaTypes/`.
