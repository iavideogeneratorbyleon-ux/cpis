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
