Discovery community posts (Task 462), migration 20261231810000. Owner-only select, no client write, cascade on account delete.
- `discovery_recipe_posts`(id, account_id, author_handle, author_name<=100, title<=100, body<=4000, status draft|published|hidden, revision, created_at, updated_at, published_at)
- `discovery_post_comments`(id, post_id, account_id, body<=2000, created_at)
- `discovery_post_saves`(account_id, post_id, created_at)
- `discovery_follows`(account_id, author_handle, created_at)
- `discovery_badges_earned`(account_id, badge_key, earned_at)
