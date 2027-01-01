-- identity_profiles.email was copied only when the auth user was created (20261209000100_identity_foundation.sql). It
-- now follows a change of the auth email; a removed email leaves the last one, since the column is not null. The update
-- at the end brings the existing profiles up to date once. Forward-only (QG-10).
create function private.on_auth_user_email_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.identity_profiles set email = new.email where id = new.id;
  return null;
end $$;
revoke execute on function private.on_auth_user_email_changed() from public, anon, authenticated;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (new.email is not null and new.email is distinct from old.email)
  execute function private.on_auth_user_email_changed();

update public.identity_profiles p set email = u.email
  from auth.users u
 where u.id = p.id and u.email is not null and p.email is distinct from u.email;
