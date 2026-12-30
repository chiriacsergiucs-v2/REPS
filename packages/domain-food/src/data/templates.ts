// Trainer food templates adapter (Task 1033, F-044; ADR-060): the trainer writes a food and sends it to chosen accepted
// clients; a client reads what was sent and saves a copy as their own personal food. Row-level security decides every
// read (ADR-009); a send gives the trainer no journal access.
import { overwrites, query, readError, runCommand, type CommandError, type ReadError } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import type { CommonCommandError, Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { IanaZone } from '@reps/shared/time';
import type { PersonalFoodBasis, PersonalFoodField, PersonalFoodValues } from '../model/personal-food.ts';
import type { EnergyUnit } from '../model/types.ts';
import { canonical, type CommandOptions } from './index.ts';

export type FoodTemplate = {
  id: Uuid;
  trainerId: AccountId;
  name: string;
  basis: PersonalFoodBasis;
  energyUnit: EnergyUnit;
  energyValue: Decimal;
  proteinPerBasis?: Decimal;
  fatPerBasis?: Decimal;
  carbohydratePerBasis?: Decimal;
  /** Grams or millilitres of the basis; a saved copy does not keep it (Task 1032). */
  defaultPortion?: Decimal;
  revision: number;
};
export type FoodTemplateSend = { templateId: Uuid; clientId: AccountId };

export type FoodTemplateInput = Omit<PersonalFoodValues, 'code'> & {
  defaultPortion?: Decimal;
  templateId?: Uuid;
  baseRevision?: number;
};

export type FoodTemplateError =
  | Invalid<PersonalFoodField | 'defaultPortion' | 'templateId' | 'entryZone'>
  | NotFound
  | StaleRevision<FoodTemplate>
  | CommonCommandError;
type Answer<T> = Promise<Result<T, CommandError<FoodTemplateError>>>;

export interface FoodTemplates {
  /** The templates the account wrote, by name. */
  listOwnTemplates(input: { trainerId: AccountId }): Promise<Result<FoodTemplate[], ReadError>>;
  /** The templates sent to the account as a client, by name. */
  listReceivedTemplates(input: { clientId: AccountId }): Promise<Result<FoodTemplate[], ReadError>>;
  /** Who each of the trainer's templates was sent to. */
  listSends(input: { trainerId: AccountId }): Promise<Result<FoodTemplateSend[], ReadError>>;
  saveTemplate(input: FoodTemplateInput, opts: CommandOptions): Answer<FoodTemplate>;
  deleteTemplate(input: { templateId: Uuid }, opts: CommandOptions): Answer<{ templateId: Uuid }>;
  sendTemplate(input: FoodTemplateSend, opts: CommandOptions): Answer<FoodTemplateSend>;
  unsendTemplate(input: FoodTemplateSend, opts: CommandOptions): Answer<FoodTemplateSend>;
  /** The client's own copy, as a personal food; a second save answers the same food. */
  copyTemplate(input: { templateId: Uuid; entryZone: IanaZone }, opts: CommandOptions): Answer<{ id: Uuid }>;
}

type Row = Omit<
  FoodTemplate,
  'energyValue' | 'proteinPerBasis' | 'fatPerBasis' | 'carbohydratePerBasis' | 'defaultPortion'
> & {
  energyValue: string | number;
  proteinPerBasis: string | number | null;
  fatPerBasis: string | number | null;
  carbohydratePerBasis: string | number | null;
  defaultPortion: string | number | null;
};
// `::text` keeps the stored decimal exact.
const COLUMNS =
  'id, trainerId:trainer_id, name, basis, energyUnit:energy_unit, energyValue:energy_value::text, ' +
  'proteinPerBasis:protein_per_basis::text, fatPerBasis:fat_per_basis::text, ' +
  'carbohydratePerBasis:carbohydrate_per_basis::text, defaultPortion:default_portion::text, revision';

function toTemplate(row: Row): FoodTemplate {
  const { energyValue, proteinPerBasis, fatPerBasis, carbohydratePerBasis, defaultPortion, ...rest } = row;
  const optional = (value: string | number | null): Decimal | undefined =>
    canonical(value === null ? null : String(value)) ?? undefined;
  const protein = optional(proteinPerBasis);
  const fat = optional(fatPerBasis);
  const carbs = optional(carbohydratePerBasis);
  const portion = optional(defaultPortion);
  return {
    ...rest,
    energyValue: canonical(String(energyValue)) as Decimal,
    ...(protein ? { proteinPerBasis: protein } : {}),
    ...(fat ? { fatPerBasis: fat } : {}),
    ...(carbs ? { carbohydratePerBasis: carbs } : {}),
    ...(portion ? { defaultPortion: portion } : {}),
  };
}

const byName = (a: FoodTemplate, b: FoodTemplate): number => a.name.localeCompare(b.name, 'ro');

export const foodTemplates: FoodTemplates = {
  async listOwnTemplates({ trainerId }) {
    const rows = await query<Row>('food_trainer_templates', COLUMNS, { trainer_id: trainerId });
    return rows.ok ? ok(rows.value.map(toTemplate).sort(byName)) : err(readError(rows.error));
  },
  async listReceivedTemplates({ clientId }) {
    const sends = await query<{ templateId: Uuid }>('food_trainer_template_sends', 'templateId:template_id', {
      client_id: clientId,
    });
    if (!sends.ok) return err(readError(sends.error));
    if (sends.value.length === 0) return ok([]);
    const rows = await query<Row>('food_trainer_templates', COLUMNS);
    if (!rows.ok) return err(readError(rows.error));
    const sent = new Set(sends.value.map((s) => s.templateId));
    return ok(
      rows.value
        .filter((r) => sent.has(r.id))
        .map(toTemplate)
        .sort(byName),
    );
  },
  async listSends({ trainerId }) {
    const rows = await query<FoodTemplateSend>(
      'food_trainer_template_sends',
      'templateId:template_id, clientId:client_id',
      { trainer_id: trainerId },
    );
    return rows.ok ? ok(rows.value) : err(readError(rows.error));
  },
  async saveTemplate(input, opts) {
    const done = await runCommand<Row, FoodTemplateError>(
      'food_save_trainer_template',
      { p_template: input },
      input.templateId ? { ...opts, overwrites: overwrites('food_template', input.templateId) } : opts,
    );
    return done.ok ? ok(toTemplate(done.value)) : done;
  },
  deleteTemplate: ({ templateId }, opts) =>
    runCommand<{ templateId: Uuid }, FoodTemplateError>(
      'food_delete_trainer_template',
      { p_template_id: templateId },
      opts,
    ),
  sendTemplate: ({ templateId, clientId }, opts) =>
    runCommand<FoodTemplateSend, FoodTemplateError>(
      'food_send_trainer_template',
      { p_template_id: templateId, p_client_id: clientId },
      opts,
    ),
  unsendTemplate: ({ templateId, clientId }, opts) =>
    runCommand<FoodTemplateSend, FoodTemplateError>(
      'food_unsend_trainer_template',
      { p_template_id: templateId, p_client_id: clientId },
      opts,
    ),
  copyTemplate: (input, opts) =>
    runCommand<{ id: Uuid }, FoodTemplateError>('food_copy_trainer_template', { p_input: input }, opts),
};
