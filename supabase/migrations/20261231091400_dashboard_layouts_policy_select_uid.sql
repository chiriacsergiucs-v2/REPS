-- Nice-to-have A7-14 of the 2026-12-20 issue ledger (Task 859): the owner policy of identity_dashboard_layouts used
-- `account_id = auth.uid()` without the `(select auth.uid())` wrapper every sibling policy uses, so auth.uid() is
-- evaluated per row instead of once per statement. The table holds at most two rows per account, so the cost is small;
-- this brings the policy in line with the convention. Same rule, same role. Forward-only (QG-10).
alter policy identity_dashboard_layouts_owner on public.identity_dashboard_layouts
  using (account_id = (select auth.uid()));
