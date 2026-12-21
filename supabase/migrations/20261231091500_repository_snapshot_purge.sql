-- Nice-to-have A6-8 of the 2026-12-20 issue ledger (Task 853): workspace_private.repository_snapshot keeps one row per
-- main sha, each holding a projection of up to 5000 items. Rows are immutable (trigger) and the executor has no delete
-- grant, so the table only grew, with nothing to purge shas the pointer no longer needs.
-- Adds an operator purge, workspace_private.repository_snapshot_purge(p_keep): for each owner it keeps the pointer's sha
-- and the p_keep newest snapshots and deletes the rest. How many to keep is the operator's call (the ledger marked it
-- [VERIFY] with the owner), so it is a required argument with no default; fewer than 1 is refused.
-- The immutability trigger still refuses every update and truncate, and refuses a delete unless the purge function has
-- set its transaction-local flag. Rights are unchanged: the executor still has no delete grant, and the purge is
-- executable by no API role (an operator runs it as the table owner, from the SQL console). Nothing here receives a
-- request. Forward-only (QG-10): the applied migration is not edited.
create or replace function workspace_private.repository_snapshot_immutable() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and current_setting('workspace_private.snapshot_purge', true) = 'on' then
    return old;
  end if;
  raise exception using errcode = '22023', message = 'snapshot_immutable';
end;
$$;

create function workspace_private.repository_snapshot_purge(p_keep integer) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_deleted integer;
begin
  if p_keep is null or p_keep < 1 then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  perform set_config('workspace_private.snapshot_purge', 'on', true);
  delete from workspace_private.repository_snapshot s
   where not exists (
           select 1 from workspace_private.repository_pointer p
            where p.owner_subject = s.owner_subject and p.sha = s.sha)
     and not exists (
           select 1
             from (select r.owner_subject, r.sha,
                          row_number() over (partition by r.owner_subject order by r.created_at desc, r.sha) as rn
                     from workspace_private.repository_snapshot r) newest
            where newest.owner_subject = s.owner_subject and newest.sha = s.sha and newest.rn <= p_keep);
  get diagnostics v_deleted = row_count;
  perform set_config('workspace_private.snapshot_purge', 'off', true);
  return v_deleted;
end;
$$;
revoke all on function workspace_private.repository_snapshot_purge(integer)
  from public, anon, authenticated, service_role, workspace_executor;
