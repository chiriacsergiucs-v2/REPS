# S5 fragments

## Tasks
- 1025: built. Share link section on SCR-114 (StoryScreen), visitor landing RT-150 SCR-128. F-026 registered. Not run in a browser.
- 1040: built. RT-151 SCR-137 over consent_sharing_by_recipient; link to SCR-033. F-064 registered. No 30/90/all choice (Question 885). Not run in a browser.
- 133: no screen code missing (TrendsScreen + Sparkline at /mancare/tendinte). Open: acceptance 3 (320 px) needs a browser run.
- 144: no screen code missing (RecipeListScreen, RecipeBuilderScreen, RecipeScreen; evidence in tasks.json is stale). Open: acceptance 4 (phone, desktop, keyboard) needs a browser run.

## test-gaps rows (tests deferred, D-729)
- Task 1025: link creation per chosen fields, landing signed out/in, unknown token, T-201 without F-026.
- Task 1040: overview per trainer and category, empty state, links, T-201 without F-064.

## contracts / data_paths
- New client reads/commands: discovery_create_share_link, discovery_continue_from_share (anon none), view consent_sharing_by_recipient. No DB change.
