// discovery web composition (ADR-032, ADR-057, Task 499): the platform-neutral model and data come from
// @reps/domain-discovery; its screens are in ./ui. Other areas reach discovery only through this file (EN-3).
export * from '@reps/domain-discovery';
export {
  CommunityFeedScreen,
  CommunityPostScreen,
  PostComposerScreen,
  ProfileEditorScreen,
  TrainerProfileScreen,
} from './ui/index.ts';
export { ProfileEditorScreen, TrainerProfileScreen, TrainerSearchScreen } from './ui/index.ts';
  InquiriesScreen,
  InquiryForm,
  ProfileEditorScreen,
  TrainerProfileScreen,
  TrainerSearchScreen,
} from './ui/index.ts';
export { ProfileEditorScreen, ShareLandingScreen, ShareLinkPanel, TrainerProfileScreen } from './ui/index.ts';
