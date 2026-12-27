/**
 * A worker's change to their own name or phone that waits for approval (team-app-fixes R10). The
 * wire shapes live in `@inventory-platform/attendance-protocol`, shared with the Stockkart Team
 * app, so the two cannot drift; this file re-exports what `core/hr` uses.
 */
export type {
  DecideProfileChangeRequest,
  ProfileChangeRequestResponse,
  ProfileChangeStatus,
  ProfileChangeValues,
} from '@inventory-platform/attendance-protocol';
