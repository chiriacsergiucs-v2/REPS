-- Exercise illustrations (F-007 Exercise library). Source: the owner's request of 2026-12-27 and the choice of
-- 2026-12-28 to keep the files in the database (docs/data-sources.md). Shared reference data: every signed-in user
-- reads it, no client write policy (PA-003, ADR-009). Forward-only and additive (QG-10).

create table public.strength_exercise_images (
  source      text not null,
  source_code text not null,
  position    integer not null check (position >= 1),
  licence     text not null,
  attribution text not null,
  source_url  text not null,
  bytes       bytea not null check (octet_length(bytes) between 1 and 500000),
  primary key (source, source_code, position),
  foreign key (source, source_code) references public.strength_exercise_catalog (source, source_code) on delete cascade
);
alter table public.strength_exercise_images enable row level security;
revoke all on public.strength_exercise_images from anon, authenticated;
grant select on public.strength_exercise_images to authenticated;
create policy strength_exercise_images_read on public.strength_exercise_images
  for select to authenticated using (true);

create function private.strength_exercise_images_upsert(p_rows jsonb)
returns integer language plpgsql set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.strength_exercise_images (source, source_code, position, licence, attribution, source_url, bytes)
  select r.source, r."sourceCode", r.position, r.licence, r.attribution, r."sourceUrl", decode(r.bytes, 'base64')
    from jsonb_to_recordset(p_rows) as r(source text, "sourceCode" text, position integer, licence text,
      attribution text, "sourceUrl" text, bytes text)
  on conflict (source, source_code, position) do update set
    licence = excluded.licence, attribution = excluded.attribution, source_url = excluded.source_url,
    bytes = excluded.bytes;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function private.strength_exercise_images_upsert(jsonb) from public;
