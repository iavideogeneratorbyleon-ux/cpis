# Database architecture

## Database isolation

CPIS uses MongoDB Atlas with the dedicated database `cpis`,
separate from Cempai.ai application data.

Both applications currently share Atlas infrastructure.
Logical database isolation does not imply dedicated physical
infrastructure or zero infrastructure cost.

## Runtime identity

The permanent CPIS database identity is `cpis_runtime`.

It uses the custom role `cpis_runtime_role`, restricted to the
CPIS collections required by the current implementation.

The previous identity `cpis_user`, which held readWrite
privileges on `cpis`, was retired during CPIS-CHG-003.

The Cempai.ai database identity was not modified.

## Runtime permission matrix

| Collection | Find | Insert | Update | Remove |
|---|---|---|---|---|
| project_decisions | Allow | Allow | Allow | Deny |
| project_governance_events | Allow | Allow | Deny | Deny |
| Other collections | Deny | Deny | Deny | Deny |

The runtime role has no inherited broad database roles.

Administrative index management, collection removal and
database removal are not authorized runtime operations.

The governance event collection is append-only relative
to the runtime identity. This does not imply immutability
against database administrators or prevent fraudulent
inserts through compromised runtime credentials.

## Collections

- `project_decisions`: implemented and verified in Atlas.
- `project_governance_events`: implemented and verified
  through transactional approval, persistence and
  authorization tests.
- `project_memory_metadata`: initially created; application
  behavior not verified. Access is not granted to the
  restricted runtime identity.
- `project_experiences`, `project_knowledge`,
  `project_incidents`, `project_changes`: planned,
  not verified as implemented.

## Decision schema baseline

Fields: project, module, title, description, rationale,
category, status, impact, source, tags, relatedDecisions,
supersedes, proposedBy, approvedAt, approvedBy,
createdAt, updatedAt.

Mongoose also supplies _id and __v.

Categories: technical, architecture, business, product,
security, design, operational.

Impact: low, medium, high.

Status: proposed, approved, rejected, deprecated.

Approval metadata defaults to null.
The initial status is proposed.

Related decisions and supersedes reference decision IDs.

### Trusted proposer attribution

Change: CPIS-CHG-004.
Work package: MB-007.

The proposedBy field identifies the authenticated
actor responsible for creating a decision proposal.

Mongoose field configuration:

- Type: String.
- trim: true.
- immutable: true.
- No default value.
- Not required at schema level.

New decisions created through the application service
must receive proposedBy from a trusted authorization
context.

The repository requires a non-empty proposer identity
for new decision creation.

Client-supplied identity fields do not determine
the persisted proposer or approver.

Historical documents without proposedBy remain valid
and readable.

No historical identity backfill was performed.

Mongoose immutability is an application-level
constraint, not an absolute database-level
immutability guarantee.

Application actor identity is separate from the
MongoDB runtime identity.

## Governance event schema baseline

The implemented governance event fields are:

- project
- decisionId
- action
- fromStatus
- toStatus
- actorId
- occurredAt
- metadata

The currently implemented event action is
`decision_approved`.

The governance event repository requires an active
transaction when creating an event.

## Verified indexes

### project_decisions

- _id_
- project_1_module_1_status_1
- project_1_category_1
- tags_1

### project_governance_events

- _id_
- decisionId_1_occurredAt_-1
- project_1_occurredAt_-1

These seven indexes were observed in Atlas during
CPIS-CHG-003.

## Transactional governance

Decision approval uses a conditional update matching the
decision ID and proposed status.

The decision update and governance event insertion are
executed within the same MongoDB transaction.

Successful approval, duplicate approval rejection,
concurrent approval handling, controlled rollback and
persistence were verified during CPIS-CHG-002.

Successful transactional approval and controlled rollback
were subsequently verified using the restricted runtime
identity during CPIS-CHG-003.

The rollback test injects a controlled failure before
governance event insertion. It does not simulate an
actual database outage or failure after event insertion.

### Identity and authorization regression

CPIS-CHG-004 verified that the identity and granular
authorization implementation preserves the existing
transactional governance behavior.

Reported verification results:

- Transactional rollback: 18/18.
- Concurrent approvals: 17/17.
- Restart and persistence: 45/45.

The rollback test verified that the authenticated
proposer attribution remains unchanged after a
controlled transaction failure.

The concurrency test verified that two authenticated
approval requests produce exactly one successful
approval and one governance event.

Restart verification confirmed persistence of decision
states, proposer and approver attribution, governance
events and historical document compatibility.

The existing runtime permission matrix was not
expanded for MB-007.

No new collections, indexes or historical data
migrations were introduced.

These results apply to the tested scenarios and do
not constitute general production certification.

Decision approval must not be confused with implementation
verification.

## Collection and index management

The runtime connection explicitly configures:

- autoIndex: false
- autoCreate: false

Application startup must not depend on automatic Mongoose
index or collection administration.

These settings do not constitute a universal database
prohibition against implicit collection creation.

New collections, indexes and runtime permissions require
explicit change control and human authorization.

## Administrative identity strategy

Approved strategy: On-Demand Migration Identity.

A temporary administrative identity, provisionally named
`cpis_migration`, will be created only when an authorized
migration requires it.

Its permissions must be limited to the approved migration.

Administrative credentials must not be stored in the
runtime environment, agent memory or LLM context.

Migration results must be verified before the temporary
identity is retired.

The migration mechanism is an approved architectural
direction, not an implemented migration subsystem.

## Testing and operational limitations

Existing tests use isolated project identifiers, including
`cpis-test` and `cpis-security-test`, within the same
database.

Test documents remain persistent unless an authorized
cleanup procedure is performed.

The legacy verifyTransactions.ts script requires review
because it accesses project_memory_metadata, which is
outside the current runtime permission matrix.

Do not broaden runtime privileges merely to satisfy a
legacy verification script.

No schema changes are authorized by this document.

## Verification references

- CPIS-CHG-002: transactional governance verification.
- CPIS-CHG-003: security verification and least privilege.
- docs/testing/01-TRANSACTIONAL-GOVERNANCE-VERIFICATION.md
- docs/testing/02-SECURITY-VERIFICATION.md
- CPIS-CHG-004: identity and authorization verification.
- docs/testing/03-IDENTITY-AND-AUTHORIZATION-VERIFICATION.md

## MB-009 Action Approval persistence

| Collection | Indexes verified on the isolated target |
|---|---|
| `project_action_approvals` | `_id_` |
| `project_action_approval_events` | `_id_`, `approvalId_1_occurredAt_-1`, `project_1_occurredAt_-1` |

The event indexes are `{ approvalId: 1, occurredAt: -1 }` and
`{ project: 1, occurredAt: -1 }`. The verified collections had no TTL
index. Approval transitions and append-only audit inserts use the same
session and transaction. The database clock applies `expiresAt > $$NOW`
to non-expiration transitions and `expiresAt <= $$NOW` to expiration.
One live two-contender race produced one consumption and one conflict.

Verification used an authenticated single-member local replica set
bound to loopback. The Runner had find, insert, update, and listIndexes
on approvals and find, insert, and listIndexes on events. The separately
authorized Cleaner had find, remove, and listIndexes on both collections.
These permissions describe only the isolated verification target.

Cleanup deleted exactly seventeen manifest-owned documents in one
transaction and preserved both collections and indexes. Shutdown sent
SIGTERM to the verified dedicated process. A restart changes the process
pin and requires authorized re-enrollment. Old manifests require
separate reconciliation before reuse. See the
[verification record](../testing/05-ACTION-APPROVAL-VERIFICATION.md).

## Structured Project Memory (Phase 02)

### Approved basis and initial scope

Architectural Vision 2.0, section 04, subsections 2–3 define memory scopes and
types, 4–6 define lifecycle, authority, and the conceptual record, 7 defines
retrieval, and 9–10 define persistence and the structured-first strategy.
[Memory Architecture](05-ARCHITECTURAL-VISION-2.0.md#04-memory-architecture)

The initial implementation covers Knowledge and Experience for Cempai.ai
project continuity. It requires exact project and module identifiers under the
existing ResourceScope rules. The broader architecture retains its approved
memory scopes.

### Record contracts

- Shared fields include revision ID, type, project, module, stable key, positive
  integer version, title, status, source, and creation time. The tuple
  (project, module, type, key) identifies the record across revisions. Tags,
  Decision IDs, the prior revision ID, and `validUntil` are optional. Source
  includes a kind, stable reference, and revision or evidence digest where
  available. Record observation time where relevant. Record the authenticated
  contributor and, on validation, the authorized validator, validation time,
  and evidence references.
  Project, module, type, and key remain immutable across revisions.
  Versions increase monotonically within each record identity.
- Knowledge contains one evidence-backed statement and its conditions of
  applicability. AI observations and proposals may enter as pending. An
  authorized validator must review their evidence before they can be presented
  as verified facts.
- Experience contains context, observation, diagnosis confidence, outcome or
  attempted resolution, and a reusable lesson. Retain unresolved causes and
  uncertain outcomes explicitly. Validation can confirm what was observed
  while leaving its cause or outcome unresolved.
- Reference existing ProjectDecision records by ID and resolve them through the
  scoped Decision service. The Decision record remains authoritative for content
  and approval. Only a readable, applicable, currently approved Decision
  governs the returned context. Documentary citations retain their source
  identity.

### Lifecycle and retrieval

Use pending, active, superseded, archived, rejected, and expired. Authorized
validation moves pending to active or rejected. Content changes create a
revision. Replace the expected active revision and record its audit event
atomically, retaining prior versions and allowing at most one active revision
per key. Preserve unresolved conflicts and their provenance. Withhold disputed
conclusions from verified facts until an authorized decision resolves the
conflict.

An active revision may transition to superseded, archived, or expired.

Use indexed deterministic queries with exact project and module, applicable
permissions, and optional key, type, and tag filters. Return bounded results
ordered by type ascending, key ascending, version descending, then ID ascending.
The default view includes only validated, active, unexpired records. Historical
retrieval is explicit. Label historical observations with their observation
time and verification scope. A past successful check is historical evidence.
Claims about current system state require current evidence. Resolve linked
records under their own access rules.

### Cempai.ai continuity example

Before planning a CPIS storage change on shared infrastructure, retrieve:

- Historical evidence. CPIS-CHG-003 recorded successful fresh connections to
  CPIS and Cempai.ai on December 8, 2026. The evidence covers connectivity at
  that time. [Security verification](../testing/02-SECURITY-VERIFICATION.md)
- Experience E-007. Assess the impact of shared infrastructure changes across
  affected applications. Verification covered database connectivity.
  [Project experiences](../memory/02-PROJECT-EXPERIENCES.md)
- Approved Decision D-011. Collection and index management requires explicit
  control. Cite the documentary decision until a persisted Decision reference
  is verified. [Project decisions](../memory/01-PROJECT-DECISIONS.md)

### Dependencies and minimum acceptance

Checkpoint 010 records MB010-A and MB010-B closed and MB-010 and SEC-03 open.
Preserve the Phase 01 gate. Operational memory requires accepted persistent
identity, scope, revocation, and Emergency Stop controls where applicable.
[Checkpoint 010](../checkpoints/010-2026-12-16.md)

- MB-011. CPIS approves the contracts and reviews a Cempai.ai continuity
  example covering a fact, a lesson, and a Decision reference.
- MB-012. Verify trusted provenance, cross-scope denial, retained revisions,
  and rejection of a concurrent or stale replacement.
- MB-013. Persist and read an authorized Knowledge record and an authorized
  Experience record. Verify that unvalidated AI observations remain pending,
  uncertainty survives storage, and Decision content is referenced by ID.
- MB-014. Verify stable, bounded retrieval for the same inputs and state.
  Check authorization, expiry, history labeling, Decision eligibility, and
  exclusion of disputed conclusions from verified facts.
- MB-015. After an authorized isolated restart, verify the same records,
  provenance, version history, Decision references, and access denials.
