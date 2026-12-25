// Story image settings adapter (Tasks 471, 473; F-137 Share a day or meal as an image): the owner's row of
// `discovery_story_settings` under row-level security and the save command `discovery_save_story_settings` (C-PL-01).
// The caller holds the operation id and passes the same one on a retry (ADR-010). Only the chosen field names are
// stored, never an image or a journal value. Imports only the backend door and the kernel (EN-3).
import { query, readError, runCommand, type CommandError, overwrites } from '@reps/backend';
import type { CommonCommandError, Invalid, StaleRevision } from '@reps/shared/errors';
import type { AccountId } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CommandOptions, ReadError } from './index.ts';

export type StorySettings = { excludedFields: string[]; revision: number };
export type StorySettingsError =
  Invalid<'excludedFields' | 'baseRevision'> | StaleRevision<StorySettings> | CommonCommandError;

export interface FoodStorySettings {
  /** `null` while the person has saved no choice. */
  getStorySettings(input: { accountId: AccountId }): Promise<Result<StorySettings | null, ReadError>>;
  /** `baseRevision: null` creates the row. */
  saveStorySettings(
    input: { excludedFields: ReadonlyArray<string>; baseRevision: number | null },
    opts: CommandOptions,
  ): Promise<Result<StorySettings, CommandError<StorySettingsError>>>;
}

export const foodStorySettings: FoodStorySettings = {
  async getStorySettings({ accountId }) {
    const rows = await query<StorySettings>('discovery_story_settings', 'excludedFields:excluded_fields,revision', {
      client_id: accountId,
    });
    if (!rows.ok) return err(readError(rows.error));
    return ok(rows.value[0] ?? null);
  },
  saveStorySettings({ excludedFields, baseRevision }, opts) {
    return runCommand<StorySettings, StorySettingsError>(
      'discovery_save_story_settings',
      { p_excluded_fields: excludedFields, p_base_revision: baseRevision },
      { ...opts, overwrites: overwrites('story_settings') },
    );
  },
};
