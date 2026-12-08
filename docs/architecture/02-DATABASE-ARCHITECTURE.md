# Database architecture
MongoDB Atlas, database `cpis`, separate from Cempai.ai data. Dedicated `cpis_user` intended to have readWrite only on `cpis`. Shared cluster does not imply separate infrastructure or zero cost.

## Collections
- `project_decisions`: implemented and observed in Atlas.
- `project_memory_metadata`: initially created; application behavior not verified.
- `project_experiences`, `project_knowledge`, `project_incidents`, `project_changes`: planned, not verified as implemented.

## Decision schema baseline
Fields: project, module, title, description, rationale, category, status, impact, source, tags, relatedDecisions, supersedes, approvedAt, approvedBy, createdAt, updatedAt. Mongoose also supplies _id and __v. Categories: technical, architecture, business, product, security, design, operational. Impact: low, medium, high. Status: proposed, approved, rejected, deprecated. Approval metadata defaults to null; initial status proposed. Related decisions and supersedes reference decision IDs. Intended indexes: project/module/status, project/category, tags; confirm current model.

Approval uses a conditional atomic update matching ID and proposed status. Do not confuse decision approval with implementation verification. Testing currently uses project `cpis-test` in the same database; isolate test data before automated destructive tests. No schema changes are authorized by this document.
