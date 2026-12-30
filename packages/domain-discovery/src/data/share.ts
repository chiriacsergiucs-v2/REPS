// Attributable share links (Tasks 1024, 1025; F-026). A link is a random token and the fields its owner left out; no
// journal value is stored or sent. The visitor is counted only by their own "continue" (Question 870). Neither command
// keeps a device record: it is never resent on its own. The database decides everything (ADR-009).
import { retryCommand, type CommandError } from '@reps/backend';
import type { Result } from '@reps/shared/result';
import type { Invalid, NotFound } from '@reps/shared/errors';
import type { OperationId, Uuid } from '@reps/shared/ids';

export type ShareLink = { linkId: Uuid; token: string; excludedFields: string[] };

export interface ShareLinkData {
  createShareLink(
    input: { excludedFields: ReadonlyArray<string> },
    opts: { operationId: OperationId },
  ): Promise<Result<ShareLink, CommandError<Invalid>>>;
  continueFromShare(
    input: { token: string },
    opts: { operationId: OperationId },
  ): Promise<Result<{ counted: boolean }, CommandError<Invalid | NotFound>>>;
}

/** The shape the database issues (`discovery_share_links.token`). */
export const isShareToken = (value: string): boolean => /^[A-Za-z0-9_-]{22}$/.test(value);

export const shareLinkData: ShareLinkData = {
  createShareLink({ excludedFields }, opts) {
    return retryCommand<ShareLink, Invalid>(
      'discovery_create_share_link',
      { p_excluded_fields: excludedFields },
      opts.operationId,
    );
  },
  continueFromShare({ token }, opts) {
    return retryCommand<{ counted: boolean }, Invalid | NotFound>(
      'discovery_continue_from_share',
      { p_token: token },
      opts.operationId,
    );
  },
};
