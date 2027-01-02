-- Task 1047: the community feed and a post's comments are read one page at a time, ordered by time and then id. These
-- indexes match those two orders. No access change.
create index discovery_recipe_posts_feed on public.discovery_recipe_posts (published_at desc, id desc)
  where status = 'published';
create index discovery_post_comments_order on public.discovery_post_comments (post_id, created_at, id);
