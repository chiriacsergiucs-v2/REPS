- `discovery_published_posts` (view, Task 462): `post_id, author_handle, author_name, title, body, published_at` of posts
  with status `published`. Readable by `anon` and `authenticated` (Question 59). No commands yet (Task 463).
- Route guard (Task 426): a route's `auth` is `signedIn` (default), `signedOut`, `any` or `public`; `public` renders
  without waiting for the session.
