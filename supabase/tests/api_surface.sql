-- EN-9 API surface (WP-024): T-020, T-186, T-226, and the exposed-function list of T-018 ("writes only through
-- functions"). docs/flow-04/data-model.md §4.8, D-436, D-438; contracts.md §3.
begin;
\ir _helpers.psql
select plan(16);

-- Exposed functions of the feature groups in the series (contracts.md §3, data-model.md §6.3). A package that adds a
-- group adds its functions here in the same pull request.
create table tap.exposed_function (signature text primary key);
insert into tap.exposed_function values
  ('public.consent_change_grant(uuid,uuid,text,text,integer)'),     -- C-CO-08, consent_core (WP-027)
  ('public.consent_create_invitation(uuid,text)'),                  -- C-CO-01, consent_invitations (WP-050)
  ('public.consent_reissue_invitation(uuid,uuid,integer)'),         -- C-CO-02 (WP-052)
  ('public.consent_cancel_invitation(uuid,uuid,integer)'),          -- C-CO-03 (WP-052)
  ('public.consent_preview_invitation(text,text)'),                 -- C-CO-04 (WP-050)
  ('public.consent_accept_invitation(uuid,text,text,boolean,boolean)'), -- C-CO-05 (WP-058)
  ('public.identity_update_display_name(uuid,text)'),              -- C-ID-06, identity_display_name (WP-026)
  ('public.identity_give_health_consent(uuid,text)'),              -- C-ID-07, identity_health_consent (WP-065)
  ('public.identity_is_admin()'),                                  -- C-ID-10, identity_admin_app_settings (Task 694)
  ('public.admin_set_app_setting(uuid,text,text,integer)'),        -- C-ID-12 (Task 694)
  ('public.identity_withdraw_health_consent(uuid)'),               -- C-ID-08 (WP-065)
  ('public.platform_min_client_version()');                        -- C-PL-05, platform_client_version (G-009, D-450)
-- strength (WP-040..WP-048) and the workout export (WP-061); one statement of their own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.strength_create_exercise(uuid,text,uuid)'),              -- C-ST-02 (WP-040)
  ('public.strength_rename_exercise(uuid,uuid,integer,text)'),      -- C-ST-03 (WP-040)
  ('public.strength_finish_session(uuid,jsonb)'),                   -- C-ST-08 (WP-041)
  ('public.strength_resume_set(uuid)'),                             -- C-ST-11 (WP-042)
  ('public.strength_list_sessions(date,date)'),                     -- C-ST-12 (WP-042)
  ('public.strength_list_sessions(date,date,integer)'),             -- C-ST-12 bounded (Task 782)
  ('public.strength_daily_series(date,date)'),                      -- PF-051 (ledger P6-21)
  ('public.strength_list_exercise_sessions(uuid,integer)'),         -- C-ST-12 one exercise (Task 782)
  ('public.strength_previous_set(uuid,uuid)'),                      -- C-ST-48 (Task 200)
  ('public.strength_previous_sets(uuid,uuid)'),                     -- 20270102200000, previous column of the set table
  ('public.strength_get_session(uuid)'),                            -- C-ST-13 (WP-042)
  ('public.strength_revise_session(uuid,uuid,integer,jsonb)'),      -- C-ST-09 (WP-042)
  ('public.strength_set_session_deleted(uuid,uuid,integer,boolean)'), -- C-ST-10 (WP-042)
  ('public.strength_set_rest_timer(uuid,uuid,integer,boolean,integer)'), -- C-ST-15 (WP-046)
  ('public.strength_save_equipment(uuid,integer,jsonb)'),           -- C-ST-19 (WP-047)
  ('public.strength_save_reminder(uuid,uuid,integer,text)'),        -- C-ST-21 (WP-048)
  ('public.strength_set_reminder_deleted(uuid,uuid,integer,boolean)'), -- C-ST-22 (WP-048)
  ('public.strength_log_activity(uuid,jsonb)'),                     -- C-ST-30 (Task 84, ADR-030)
  ('public.strength_revise_activity(uuid,uuid,integer,jsonb)'),     -- C-ST-31 (Task 84)
  ('public.strength_set_activity_deleted(uuid,uuid,integer,boolean)'), -- C-ST-32 (Task 84)
  ('public.strength_list_activities(date,date)'),                   -- C-ST-33 (Task 84)
  ('public.strength_reassign_sets(uuid[],uuid,uuid)'),              -- C-ST-34 (Task 244)
  ('public.strength_create_location(uuid,text)'),                   -- C-ST-35 (Task 292)
  ('public.strength_set_location_equipment(uuid,uuid,integer,jsonb)'), -- C-ST-46 (Task 768)
  ('public.strength_rename_location(uuid,uuid,integer,text)'),      -- ADR-062 Locuri
  ('public.strength_delete_location(uuid,uuid,integer)'),
  ('public.strength_set_exercise_equipment(uuid,uuid,integer,jsonb)'), -- C-ST-47 (Task 768)
  ('public.transfer_export_workouts()');                            -- C-TR-07 (WP-061)

-- body measurements (Task 355, ADR-059); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.body_save_measurement(uuid,uuid,integer,jsonb)'),        -- C-BO-01
  ('public.body_set_measurement_deleted(uuid,uuid,integer,boolean)'), -- C-BO-02
  ('public.body_delete_all_measurements(uuid)');                    -- C-BO-04

-- care circle (Task 389); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.consent_create_circle(uuid,text)'),
  ('public.consent_invite_member(uuid,uuid,text,jsonb)'),
  ('public.consent_accept_circle_invitation(uuid,text)'),
  ('public.feeding_log_event(uuid,uuid,text,timestamp with time zone)'),
  ('public.consent_circle_roster(uuid)'),
  ('public.consent_circle_events_list(uuid,integer)'),
  ('public.consent_remove_circle_member(uuid,uuid,uuid)'),
  ('public.consent_cancel_circle_invitation(uuid,uuid)'),
  ('public.consent_leave_circle(uuid,uuid)');

-- menstrual cycle tracking (Task 363, ADR-058); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.health_give_cycle_consent(uuid,text)'),
  ('public.health_withdraw_cycle_consent(uuid)'),
  ('public.health_save_cycle_entry(uuid,integer,jsonb)'),
  ('public.health_set_cycle_entry_deleted(uuid,uuid,integer,boolean)'),
  ('public.health_delete_cycle_data(uuid)'),
  ('public.health_set_cycle_sharing(uuid,uuid,integer,jsonb)'),
  ('public.health_cycle_estimate()'),
  ('public.health_trainer_cycle(uuid,date,date)');

-- social friends and groups (Task 404); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.social_get_friend_code(uuid)'),
  ('public.social_request_friend(uuid,text,boolean)'),
  ('public.social_accept_friend(uuid,uuid,boolean)'),
  ('public.social_remove_friend(uuid,uuid)'),
  ('public.social_set_friend_visibility(uuid,uuid,text)'),
  ('public.social_create_group(uuid,text)'),
  ('public.social_invite_to_group(uuid,uuid,uuid)'),
  ('public.social_join_group(uuid,uuid)'),
  ('public.social_leave_group(uuid,uuid)'),
  ('public.consent_delete_event(uuid,uuid)'), ('public.consent_delete_circle(uuid,uuid)'),
  ('public.social_rotate_friend_code(uuid)'), ('public.social_block_friend(uuid,uuid)'),
  ('public.social_unblock(uuid,uuid)'),
  ('public.social_remove_group_member(uuid,uuid,uuid)'),
  ('public.social_overview()'),
  ('public.social_get_group(uuid)');

-- transfer import (WP-063, WP-064); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.transfer_import_candidates(text[],date[])'),             -- C-TR-04 (WP-063)
  ('public.transfer_import_batch(uuid,jsonb)');                     -- C-TR-06 (WP-064)

-- imported activities (Task 274); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.transfer_import_activities(uuid,jsonb)');

insert into tap.exposed_function values
  ('public.food_save_entry(uuid,jsonb)'),                           -- C-FO-01 (WP-031, WP-032, WP-033, WP-035)
  ('public.food_revise_entry(uuid,uuid,integer,jsonb)'),            -- C-FO-02 (WP-034)
  ('public.food_set_entry_deleted(uuid,uuid,integer,boolean)'),     -- C-FO-03, C-FO-04 (WP-034)
  ('public.food_replace_energy_only(uuid,uuid,integer,jsonb)'),     -- C-FO-05 (WP-035)
  ('public.food_save_water(uuid,jsonb)'),                           -- C-FO-13 (WP-093)
  ('public.food_set_water_deleted(uuid,uuid,integer,boolean)'),     -- C-FO-14 (WP-093)
  ('public.food_start_fast(uuid,timestamp with time zone)'),                     -- C-FO-17 (WP-094)
  ('public.food_end_fast(uuid,uuid,timestamp with time zone)'),                  -- C-FO-18 (WP-094)
  ('public.food_revise_fast(uuid,uuid,integer,timestamp with time zone,timestamp with time zone)'), -- C-FO-19 (WP-094)
  ('public.food_save_goal(uuid,jsonb)'),                            -- C-FO-22 (WP-096)
  ('public.food_set_trainer_goal(uuid,uuid,jsonb)'),                -- C-FO-23 (WP-096)
  ('public.food_get_goals()'),                                      -- C-FO-24 (WP-096)
  ('public.food_save_target(uuid,jsonb)');                          -- C-FO-29 (WP-098)

-- food repeat and food export (Tasks 79, 96); one statement of their own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_repeat_entry(uuid,uuid,date[])'),                   -- C-FO-34 (Task 79)
  ('public.food_save_saved_meal(uuid,jsonb)'),                      -- C-FO-38 (Task 147)
  ('public.food_log_saved_meal(uuid,uuid,date,text)'),               -- C-FO-39 (Task 147)
  ('public.transfer_export_food(date,date)');                       -- C-TR-10 (Task 96)

-- food settings (Task 303); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_set_settings(uuid,jsonb)');                         -- C-FO-40 (Task 303, PT-600)
-- food catalog issue report (Task 331); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_report_catalog_issue(uuid,jsonb)');                -- C-FO-48 (Task 331)
-- food routine item editor (Task 197); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_save_routine_item(uuid,jsonb)');                    -- C-FO-52 (Task 197)
-- food weekly budget (Task 211); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_set_weekly_budget(uuid,jsonb)'),                   -- C-FO-53 (Task 211)
  ('public.food_week_progress(date)');                              -- C-FO-54 (Task 211)
-- training schedule (Task 156, F-108); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.strength_save_schedule_day(uuid,integer,jsonb)'),        -- C-ST-43 (Task 156)
  ('public.strength_set_schedule_override(uuid,integer,jsonb)'),    -- C-ST-44 (Task 156)
  ('public.strength_get_week_schedule(date)');                      -- C-ST-45 (Task 156)
-- food plan settings (Task 316); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_set_plan_settings(uuid,jsonb)');                   -- C-FO-56 (Task 316)
-- personal foods, library recipes and meal ideas (Tasks 139, 290, 281, 313); one statement of its own.
insert into tap.exposed_function values
  ('public.food_save_personal_food(uuid,jsonb)'),                  -- C-FO-60 (Tasks 139, 290)
  ('public.food_delete_personal_food(uuid,jsonb)'),                -- F-099 soft delete (Watercolor screens)
  ('public.food_search_library(text,integer,text)'),               -- C-FO-62 (Tasks 281, 324)
  ('public.food_meal_ideas(date,numeric,text,integer,text)');      -- C-FO-63 (Tasks 313, 326)
-- questionnaires and the onboarding mark (Tasks 459, 479); one statement of its own.
insert into tap.exposed_function values
  ('public.coaching_define_questionnaire(uuid,uuid,text[],integer,integer)'),
  ('public.coaching_answer_questionnaire(uuid,uuid,date,text[],integer)'),
  ('public.coaching_skip_questionnaire(uuid,uuid,date)'),
  ('public.identity_mark_onboarding_seen(uuid)');
-- food catalog reads (Tasks 248, 252); one statement of its own.
insert into tap.exposed_function values
  ('public.food_search_catalog(text,integer,boolean)'),                   -- C-FO-72 (Task 248)
  ('public.food_lookup_gtin(text)'),                              -- C-FO-73 (Task 252)
  ('public.food_catalog_extras(uuid)');                           -- C-FO-102
-- food recent entries and text match (Tasks 262, 264); one statement of its own.
insert into tap.exposed_function values
  ('public.food_recent_entries(integer)'),                         -- C-FO-79 (Task 262)
  ('public.food_match_text(text)');                                -- C-FO-80 (Task 264)
-- servings and recipes (Tasks 193, 142); one statement of its own.
insert into tap.exposed_function values
  ('public.food_save_serving(uuid,jsonb)'),                       -- C-FO-64 (Task 193)
  ('public.food_save_recipe(uuid,jsonb)');                         -- C-FO-65 (Task 142)
-- deleting plans and the grocery list (ADR-049); one statement of its own.
insert into tap.exposed_function values
  ('public.food_delete_meal_plans(uuid)'),                         -- C-FO-96
  ('public.food_delete_grocery_list(uuid)');                       -- C-FO-97
-- day review (Task 232); one statement of its own.
insert into tap.exposed_function values
  ('public.food_clear_day_review(uuid,date)'),                    -- C-FO-103 (Task 234)
  ('public.food_set_day_reviewed(uuid,date)'),                    -- C-FO-66 (Task 232)
  ('public.food_get_day_review(uuid,date)');                       -- C-FO-67 (Task 232)
-- food favourites (Task 258); one statement of its own.
insert into tap.exposed_function values
  ('public.food_set_favourite(uuid,jsonb,boolean)');               -- C-FO-74 (Task 258)
-- food ratings (Task 267); one statement of its own.
insert into tap.exposed_function values
  ('public.food_set_rating(uuid,jsonb,numeric)');                  -- C-FO-76 (Task 267)
-- food meal labels (Task 230); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_save_meal_labels(uuid,jsonb)');                    -- C-FO-55 (Task 230)
-- food meal slots (Task 202, ADR-036); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_save_meal_slots(uuid,jsonb)');                     -- C-FO-68 (Task 202)
-- weekly meal plan (Task 169); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_save_plan(uuid,jsonb)'),                            -- C-FO-81 (Task 169)
  ('public.food_activate_plan(uuid,jsonb)'),                        -- C-FO-82 (Task 169)
  ('public.food_add_plan_day_to_diary(uuid,jsonb)'),                -- C-FO-85 (Task 170)
  ('public.food_swap_plan_item(uuid,jsonb)'),                       -- C-FO-86 (Task 174)
  ('public.food_lock_plan_item(uuid,jsonb)'),                       -- C-FO-87 (Task 174)
  ('public.food_unlock_plan_item(uuid,jsonb)'),                     -- C-FO-89 (Question 859)
  ('public.food_plan_swap_candidates(uuid,uuid)');                  -- C-FO-88 (Task 174)
-- plan template apply (Task 451); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_apply_plan_template(uuid,jsonb)');                  -- C-FO-104 (Task 451)
-- grocery list (Tasks 164, 165); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_save_grocery_list(uuid,jsonb)'),                    -- C-FO-90 (Task 164)
  ('public.food_check_grocery_item(uuid,jsonb)'),                   -- C-FO-91 (Task 164)
  ('public.food_build_grocery_list(uuid,jsonb)');                   -- C-FO-92 (Tasks 165, 173)
-- prep session read (Task 177); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_prep_session(uuid)');                               -- C-FO-99 (Task 177)
-- recipe steps write (Task 179); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_save_recipe_steps(uuid,jsonb)');                    -- C-FO-100 (Task 179)
-- library recipe copy (Task 283); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_copy_library_recipe(uuid,jsonb)');                  -- C-FO-101 (Task 283)
-- exercise catalog search (Task 932); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.strength_search_exercise_catalog(text)'),
  ('public.strength_get_catalog_exercise(uuid)');               -- C-ST-52
-- meal targets (Task 208); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_set_meal_target(uuid,jsonb)');                     -- C-FO-69 (Task 208)
-- trainer read of entry times (Task 905); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_client_entry_times(uuid,date)');                   -- C-FO-08 (Task 905)
-- schedule override removal (Task 158); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.strength_remove_schedule_override(uuid,integer,jsonb)'); -- C-ST-49 (Task 158)
-- dashboard layouts (Task 756, F-098); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.identity_get_dashboard_layout(text)'),                    -- C-ID-13 (Task 756)
  ('public.identity_set_dashboard_layout(uuid,text,jsonb,integer)'); -- C-ID-14 (Task 756)
-- named layouts (Task 913, F-098); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.identity_list_named_layouts(text)'),                              -- C-ID-23 (Task 913)
  ('public.identity_save_named_layout(uuid,text,text,jsonb,uuid,integer)'), -- C-ID-24 (Task 913)
  ('public.identity_delete_named_layout(uuid,uuid)');                        -- C-ID-25 (Task 913)
-- recall state (Task 222, F-121); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.identity_get_recall_state()'),                           -- C-ID-15 (Task 222)
  ('public.identity_dismiss_recall(uuid,jsonb)');                   -- C-ID-16 (Task 222)
-- weekly check-in (Task 224, F-121); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.identity_get_weekly_checkin(date)'),                     -- C-ID-17 (Task 224)
  ('public.identity_set_weekly_checkin(uuid,jsonb)');               -- C-ID-18 (Task 224)
-- food daily series and routine suggestions (Tasks 131, 195); one statement of their own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_daily_series(date,date)'),                          -- C-FO-35 (Task 131)
  ('public.food_confirm_suggestion(uuid,uuid,date,text)'),          -- C-FO-36 (Task 195)
  ('public.food_skip_suggestion(uuid,uuid,date)');                  -- C-FO-37 (Task 195)

-- Trainer reads and coaching (WP-059, WP-036, WP-055, WP-056, WP-057).
insert into tap.exposed_function values
  ('public.strength_list_client_sessions(uuid,date,date)'),         -- C-ST-12 trainer (WP-059)
  ('public.strength_list_client_sessions(uuid,date,date,integer)'), -- C-ST-12 trainer bounded (Task 782)
  ('public.strength_client_previous_sessions(uuid)'),               -- C-CH-12 input, trainer (Task 782)
  ('public.strength_get_client_session(uuid)'),                     -- C-ST-13 trainer (WP-059)
  ('public.food_get_client_day(uuid,date)'),                        -- C-FO-08 (WP-036)
  ('public.coaching_publish_note(uuid,uuid,integer,text)'),         -- C-CH-01 (WP-055)
  ('public.coaching_edit_note(uuid,uuid,integer,text)'),            -- C-CH-02 (WP-055)
  ('public.coaching_record_note_displayed(uuid)'),                  -- C-CH-04 (WP-055)
  ('public.coaching_unread_note_counts()'),                        -- C-CH-13 (G-001)
  ('public.coaching_save_prep_note(uuid,uuid,integer,text)'),       -- C-CH-09 (WP-056)
  ('public.coaching_set_prep_note_hidden(uuid,uuid,integer,boolean)'), -- C-CH-10 (WP-056)
  ('public.coaching_add_comment(uuid,uuid,text)'),                  -- C-CH-05 (WP-057)
  ('public.coaching_edit_comment(uuid,uuid,integer,text)'),         -- C-CH-06 (WP-057)
  ('public.coaching_set_comment_deleted(uuid,uuid,integer,boolean)'), -- C-CH-07 (WP-057)
  ('public.coaching_schedule_message(uuid,uuid,text,timestamp with time zone)'), -- C-CH-14 (Task 297)
  ('public.coaching_edit_scheduled_message(uuid,uuid,integer,text,timestamp with time zone)'), -- C-CH-15 (Task 297)
  ('public.coaching_set_week_tag(uuid,uuid,date,text)'),            -- C-CH-16 (Task 341)
  ('public.coaching_clear_week_tag(uuid,uuid,date)'),               -- C-CH-17 (Task 341)
  ('public.transfer_preview_undo(uuid[])'),                         -- PF-120 (ledger P6-22)
  ('public.transfer_undo_import(uuid,uuid)'),                       -- C-TR-12 (Task 198)
  ('public.strength_recent_records(integer)'),                      -- C-ST-53
  ('public.coaching_session_note_counts(uuid[])');                  -- C-CH-24

-- DP-01 private Workspace planning RPC boundary.
insert into tap.exposed_function values
  ('public.workspace_get_planning(smallint,text,text[],bigint)'),
  ('public.workspace_mutate_planning(smallint,uuid,text,text,bigint,jsonb)'),
  ('public.workspace_preview_legacy(smallint,text,text)'),
  ('public.workspace_import_legacy(smallint,uuid,text,text,text)'),
  ('public.workspace_reconcile_planning(smallint,uuid,text,text)'),
  ('public.workspace_list_views(smallint)'),                        -- WS-15 saved views (DP-04)
  ('public.workspace_save_view(smallint,uuid,uuid,bigint,jsonb)'),  -- WS-15 saved views (DP-04)
  ('public.workspace_record_execution_intent(smallint,uuid,jsonb)'),  -- WS-23 execution control (DP-06)
  ('public.workspace_claim_execution(smallint,uuid,uuid,integer)'),   -- WS-23 execution control (DP-06)
  ('public.workspace_take_execution_lease(smallint,uuid,integer)'),   -- WS-23 execution control (DP-06)
  ('public.workspace_apply_execution_event(smallint,uuid,bigint,text)'), -- WS-23 execution control (DP-06)
  ('public.workspace_record_repository_delivery(smallint,text,jsonb)'),                -- WS-20 repository sync (DP-05)
  ('public.workspace_record_repository_snapshot(smallint,text,text,text,jsonb)'),      -- WS-20 repository sync (DP-05)
  ('public.workspace_advance_repository_pointer(smallint,text,bigint,text)'),          -- WS-20 repository sync (DP-05)
  ('public.workspace_reconcile_repository_pointer(smallint,text,bigint)'),             -- WS-20 repository sync (DP-05)
  ('public.workspace_record_repository_attempt(smallint,uuid,text,text,text)'),        -- WS-20 repository sync (DP-05)
  ('public.workspace_request_wp(smallint,uuid,jsonb)'),                                -- WS-24 work-package request
  ('public.workspace_settle_wp_request(smallint,uuid,text,text)'),                     -- WS-24 work-package request
  ('public.workspace_list_wp_requests(smallint)');
-- notification preferences (Task 108, F-009); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.identity_get_notification_preferences()'),                  -- C-ID-19 (Task 108)
  ('public.identity_save_notification_preference(uuid,jsonb)');        -- C-ID-20 (Task 108)
-- coaching digest (Task 300, F-072); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.coaching_digest_list()'),                                   -- C-CH-19 (Task 300)
  ('public.coaching_mark_client_seen(uuid,jsonb)');
-- activity source preference and imported activities (Task 277, F-126); one statement of its own.
insert into tap.exposed_function values
  ('public.transfer_set_activity_source_preference(uuid,text,text)'),
  ('public.transfer_list_imported_activities()'),
  ('public.transfer_list_activity_source_preferences()');
-- story settings (Task 471, F-137); one statement of its own.
insert into tap.exposed_function values
  ('public.discovery_save_story_settings(uuid,text[],integer)'); -- C-DI-01 (Task 471)                    -- C-CH-20 (Task 300)                                     -- WS-24 work-package request
-- trainer profile (Task 498, F-076); one statement of its own.
insert into tap.exposed_function values
  ('public.discovery_publish_profile(uuid,text,text,text,text,text,boolean,integer)'); -- C-DI-02 (Task 498)
insert into tap.exposed_function values
  ('public.transfer_export_journal()');                             -- C-TR-18 (Task 908)
-- calorie targets and measurement range (Tasks 429, 437; ADR-059); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.body_propose_calorie_target(uuid,jsonb)'),           -- C-BO-05
  ('public.body_accept_calorie_target(uuid,uuid,integer)'),     -- C-BO-06
  ('public.body_decline_calorie_target(uuid,uuid,integer)'),    -- C-BO-07
  ('public.body_measurements_between(date,date)'),              -- C-BO-08
  ('public.body_delete_all_calorie_targets(uuid)');             -- C-BO-09
-- today checklist (Task 446); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.food_add_plan_day_item(uuid,jsonb)'),                    -- C-FO-112 (Task 446)
  ('public.food_set_plan_day_item_state(uuid,jsonb)'),              -- C-FO-113 (Task 446)
  ('public.food_update_plan_day_item(uuid,jsonb)'),                 -- C-FO-115
  ('public.food_delete_plan_day_item(uuid,jsonb)');                 -- C-FO-116
-- trainer search, invitation accept, share links (Tasks 500, 504, 1024); one statement of its own.
insert into tap.exposed_function values
  ('public.discovery_set_search_terms(uuid,text,text,integer)'),    -- C-DI-09 (Task 500)
  ('public.discovery_search_trainers(text,text)'),                  -- C-DI-10 (Task 500)
  ('public.discovery_accept_invitation(uuid,uuid,boolean,boolean)'), -- C-DI-11 (Task 504)
  ('public.discovery_create_share_link(uuid,text[])'),              -- C-DI-12 (Task 1024)
  ('public.discovery_continue_from_share(uuid,text)');              -- C-DI-13 (Task 1024)
-- Task 1032 (ADR-060): trainer food templates.
insert into tap.exposed_function values
  ('public.food_save_trainer_template(uuid,jsonb)'),
  ('public.food_delete_trainer_template(uuid,uuid)'),
  ('public.food_send_trainer_template(uuid,uuid,uuid)'),
  ('public.food_unsend_trainer_template(uuid,uuid,uuid)'),
  ('public.food_copy_trainer_template(uuid,jsonb)');
-- Task 502 (ADR-057): inquiries.
insert into tap.exposed_function values
  ('public.discovery_send_inquiry(uuid,uuid,text)'),
  ('public.discovery_decline_inquiry(uuid,uuid)'),
  ('public.discovery_accept_inquiry(uuid,uuid,text)');
-- Task 1046: block the sender of an inquiry.
insert into tap.exposed_function values
  ('public.discovery_block_inquirer(uuid,uuid)');          -- C-DI-17

-- Task 1020: coaching plan commands.
insert into tap.exposed_function values
  ('public.coaching_save_plan(uuid,jsonb)'),
  ('public.coaching_delete_plan(uuid,uuid)'),
  ('public.coaching_assign_plan(uuid,uuid,uuid,date)'),
  ('public.coaching_unassign_plan(uuid,uuid)');
-- Task 1044: move assignment command.
insert into tap.exposed_function values
  ('public.coaching_move_assignment(uuid,uuid,date)');
insert into tap.exposed_function values
  ('public.body_save_profile(uuid,jsonb)'),
  ('public.body_delete_all_profile(uuid)'),
  ('public.strength_save_routine(uuid,uuid,integer,jsonb)'),
  ('public.strength_delete_routine(uuid,uuid,integer)'),
  ('public.strength_delete_all_routines(uuid)'),
  ('public.strength_list_routines()');
-- Tasks 339 and 1041: changes kept from a workout, starter routine links.
insert into tap.exposed_function values
  ('public.strength_update_routine_from_session(uuid,uuid,integer,uuid,jsonb)'),
  ('public.coaching_create_starter_link(uuid,uuid)'),
  ('public.coaching_delete_starter_link(uuid,uuid)'),
  ('public.coaching_get_starter_routine(text)'),
  ('public.coaching_save_starter_routine(uuid,text,integer)');

create view tap.funcs as
  select p.oid, n.nspname, p.proname, p.prosecdef, p.proconfig, p.prosrc,
         n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as sig,
         regexp_replace(n.nspname || '.' || p.proname || '(' ||
           pg_catalog.oidvectortypes(p.proargtypes) || ')', ',\s+', ',', 'g') as plain_sig
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private', 'workspace_private') and p.prokind in ('f', 'p');

-- T-226 (D-436, sql-checks.sql C1).
select is_empty(
  $$ select r.rolname || ' ' || f.sig from tap.funcs f cross join (values ('anon'), ('authenticated')) r(rolname)
     where f.nspname = 'private' and f.proname <> 'can_read' and has_function_privilege(r.rolname, f.oid, 'EXECUTE') $$,
  'T-226 no private function except can_read is executable by anon or authenticated');
select ok(has_function_privilege('authenticated', 'private.can_read(uuid,uuid,text,date)', 'EXECUTE')
          and not has_function_privilege('anon', 'private.can_read(uuid,uuid,text,date)', 'EXECUTE'),
  'T-226 private.can_read is executable by authenticated only');
select ok(exists (select 1 from pg_default_acl d where d.defaclrole = 'postgres'::regrole and d.defaclnamespace = 0
                    and d.defaclobjtype = 'f')
          and not exists (select 1 from pg_default_acl d, aclexplode(d.defaclacl) a
                          where d.defaclrole = 'postgres'::regrole and d.defaclnamespace = 0
                            and d.defaclobjtype = 'f' and a.grantee = 0),
  'T-226 the migration role''s default privileges revoke EXECUTE from PUBLIC');
create function private.tap_probe() returns int language sql as $$ select 1 $$;
select ok(not has_function_privilege('anon', 'private.tap_probe()', 'EXECUTE')
          and not has_function_privilege('authenticated', 'private.tap_probe()', 'EXECUTE'),
  'T-226 a function created later in private is not executable by API roles');

-- EN-9: exactly the listed functions are executable by authenticated.
select is_empty(
  $$ select signature from tap.exposed_function e
     where not exists (select 1 from tap.funcs f where f.plain_sig = e.signature
                         and has_function_privilege('authenticated', f.oid, 'EXECUTE')) $$,
  'T-018 EN-9 every listed command is executable by authenticated');
select is_empty(
  $$ select sig from tap.funcs f where f.nspname = 'public' and has_function_privilege('authenticated', f.oid, 'EXECUTE')
       and f.plain_sig not in (select signature from tap.exposed_function) $$,
  'T-018 EN-9 no other public function is executable by authenticated');

-- T-020: the anonymous role (public key only) reaches no table, view or function.
select is_empty(
  $$ select sig from tap.funcs f where has_function_privilege('anon', f.oid, 'EXECUTE') $$,
  'T-020 no public or private function is executable by anon');
select is_empty(
  $$ select n.nspname || '.' || c.relname || ' -> ' || coalesce(tap.as_role('anon', null,
              format('select count(*)::int from %I.%I', n.nspname, c.relname))->>'sqlstate', 'readable')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
       and tap.as_role('anon', null, format('select count(*)::int from %I.%I', n.nspname, c.relname))->>'sqlstate'
           is distinct from '42501'
       -- The one published-only view a signed-out visitor reads (owner answer to Question 59, Task 462).
       and c.relname <> 'discovery_published_posts' $$,
  'T-020 every table and view in public refuses an anonymous read');
select ok(tap.as_role('anon', null, 'select count(*)::int from public.discovery_published_posts') ? 'value',
  'T-020 a signed-out visitor reads the published posts');
select is(
  tap.as_role('anon', null, $$ select public.consent_change_grant(gen_random_uuid(), gen_random_uuid(),
                                'workouts', 'not_shared', 1) $$)->>'sqlstate',
  '42501', 'T-020 an anonymous call of a command is refused');

-- T-245 (G-009, D-450): the minimum client build is readable by a signed-in account only, never by anon.
select ok(has_function_privilege('authenticated', 'public.platform_min_client_version()', 'EXECUTE')
          and not has_function_privilege('anon', 'public.platform_min_client_version()', 'EXECUTE'),
  'T-245 platform_min_client_version is executable by authenticated and not by anon');
select is(
  tap.as_role('anon', null, $$ select public.platform_min_client_version() $$)->>'sqlstate',
  '42501', 'T-245 an anonymous call of platform_min_client_version is refused');

-- T-186: fixed search_path on every security definer function; commands derive the actor from the session.
select is_empty(
  $$ select sig from tap.funcs where prosecdef
       and not exists (select 1 from unnest(coalesce(proconfig, '{}')) c where c like 'search_path=%') $$,
  'T-186 every security definer function sets a fixed search_path');
select is_empty(
  $$ select sig from tap.funcs where nspname = 'public' and prosecdef and prosrc !~ 'auth\.uid\(\)'
       and not (
         proname in ('workspace_get_planning', 'workspace_mutate_planning', 'workspace_preview_legacy', 'workspace_import_legacy',
                     'workspace_reconcile_planning', 'workspace_list_views', 'workspace_save_view',
                     'workspace_record_execution_intent', 'workspace_claim_execution',
                     'workspace_take_execution_lease', 'workspace_apply_execution_event',
                     'workspace_record_repository_delivery', 'workspace_record_repository_snapshot',
                     'workspace_advance_repository_pointer', 'workspace_reconcile_repository_pointer',
                     'workspace_record_repository_attempt', 'workspace_request_wp',
                     'workspace_settle_wp_request', 'workspace_list_wp_requests')
         and prosrc ~ 'begin\s+perform workspace_private\.require_owner\(\);'
       ) $$,
  'T-186 public security definers derive the actor from auth.uid() directly or via the Workspace owner guard');
select ok(
  (select btrim(prosrc, E'\n ') = 'select auth.uid()' and prosecdef
     from tap.funcs where plain_sig = 'workspace_private.planning_actor()')
  and (select prosrc ~ 'caller_subject uuid := workspace_private\.planning_actor\(\)'
     from tap.funcs where plain_sig = 'workspace_private.require_owner()')
  and not has_schema_privilege('workspace_executor', 'auth', 'USAGE'),
  'T-186 Workspace uses a narrow native session bridge with no auth schema privilege for its executor');
select is_empty(
  $$ select f.sig from tap.funcs f, pg_proc p, unnest(coalesce(p.proargnames, '{}')) a
     where p.oid = f.oid and f.nspname = 'public'
       and a ~* '^p_(actor|user|account|caller|author)(_id)?$' $$,
  'T-186 no public function takes the actor as a parameter');

select * from finish();
rollback;
