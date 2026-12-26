-- Task 480: the walkthrough is for new accounts only (acceptance 1), so accounts that exist when it ships count as seen.
update public.identity_profiles set onboarding_seen_at = now() where onboarding_seen_at is null;
