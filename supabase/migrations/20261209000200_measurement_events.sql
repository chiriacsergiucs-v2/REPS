-- measurement_events (WP-028; F-013). Source: docs/flow-04/data-model.md §4.2 (D-413, ADR-016, BR-044).
-- Append-only pilot events: ids only, no foreign keys, whitelisted attributes, written in a subtransaction.

create table public.measurement_events (
  id               bigint generated always as identity primary key,
  event_type       text not null check (event_type in (
                     'account_created', 'invitation_issued', 'invitation_reissued', 'invitation_cancelled',
                     'invitation_opened', 'invitation_accepted', 'grant_changed', 'food_entry_created',
                     'workout_session_confirmed', 'note_published', 'note_publication_denied', 'note_displayed',
                     'comment_saved', 'import_batch_confirmed', 'export_downloaded', 'account_deleted')),
  occurred_at      timestamptz not null default now(),
  actor_id         uuid, client_id uuid, trainer_id uuid, relationship_id uuid, invitation_id uuid,
  session_id       uuid, note_id uuid, comment_id uuid, entry_id uuid, batch_id uuid, grant_version_id uuid,
  attrs            jsonb not null default '{}'::jsonb
    constraint measurement_events_attrs_whitelist
    check (jsonb_typeof(attrs) = 'object'
       and (attrs - array['route','elapsed_ms','category','state','sharing_state','row_count','imported_count',
                          'duplicate_count','unresolved_count']) = '{}'::jsonb)   -- no content keys (BR-044)
);
alter table public.measurement_events enable row level security;   -- no client policy; the operator reads
create index measurement_events_type_time on public.measurement_events (event_type, occurred_at);
create unique index measurement_events_note_displayed_once
  on public.measurement_events (note_id) where event_type = 'note_displayed';   -- first display only [B:706]

-- Append-only guard, shared by every append-only table (D-337, D-412).
create function private.forbid_change() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'append-only table %', tg_table_name; end $$;
create trigger measurement_events_append_only before update or delete on public.measurement_events
  for each row execute function private.forbid_change();

-- C-ME-01 recordEvent. Same transaction as the command (ADR-016); a failed insert is caught in a subtransaction so the
-- user action still completes and the gap stays visible as a missing event (BR-044, reconciliation R-11).
create function private.record_event(p_type text, p_ids jsonb, p_attrs jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  begin
    insert into public.measurement_events (event_type, actor_id, client_id, trainer_id, relationship_id,
      invitation_id, session_id, note_id, comment_id, entry_id, batch_id, grant_version_id, attrs)
    select p_type, x.actor_id, x.client_id, x.trainer_id, x.relationship_id, x.invitation_id, x.session_id,
           x.note_id, x.comment_id, x.entry_id, x.batch_id, x.grant_version_id, p_attrs
    from jsonb_to_record(p_ids) as x(actor_id uuid, client_id uuid, trainer_id uuid, relationship_id uuid,
      invitation_id uuid, session_id uuid, note_id uuid, comment_id uuid, entry_id uuid, batch_id uuid,
      grant_version_id uuid)
    on conflict do nothing;                                    -- note_displayed: first display only
  exception when others then
    raise warning 'measurement event % not recorded', p_type;  -- type only, never content
  end;
end $$;

-- Account lifecycle events (measurement -> identity is an allowed edge; D-430).
create function private.on_profile_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.record_event('account_created', jsonb_build_object('actor_id', new.id));
  return new;
end $$;
create trigger measurement_account_created after insert on public.identity_profiles
  for each row execute function private.on_profile_created();

create function private.on_profile_deleted() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.record_event('account_deleted', jsonb_build_object('actor_id', old.id));   -- ids only (BR-044)
  return old;
end $$;
create trigger measurement_account_deleted after delete on public.identity_profiles
  for each row execute function private.on_profile_deleted();
