// social web composition (ADR-032, Task 402): the platform-neutral model and data come from @reps/domain-social; screens,
// when a task adds them, stay here (apps/web/src/domains/social/ui). Other areas reach social only through this file (EN-3).
export * from '@reps/domain-social';
export { FriendRequestScreen, FriendsListScreen, GroupScreen } from './ui/index.ts';
