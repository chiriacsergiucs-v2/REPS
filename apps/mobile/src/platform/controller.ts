// The data controller's identity on the phone (ADR-027, ADR-032, Task 721, owner decision 2026-12-17, Question 177):
// the firm's name, CUI, Trade Register number and contact come from the build, like the web's VITE_CONTROLLER_*
// (apps/web/src/platform/controller.ts), here as EXPO_PUBLIC_CONTROLLER_* (set per EAS profile, owner action OA-17). Expo
// inlines `process.env.EXPO_PUBLIC_*` only as a static member access, so the names are written out. The parsing is the
// shared one (@reps/shared/controller); until the owner sets a value its field shows the approved placeholder (D-491).
import { parseControllerIdentity, type ControllerParse, type ControllerRaw } from '@reps/shared/controller';

/** The four build values as Expo inlined them. */
export const controllerRaw: ControllerRaw = {
  name: process.env.EXPO_PUBLIC_CONTROLLER_NAME,
  cui: process.env.EXPO_PUBLIC_CONTROLLER_CUI,
  regCom: process.env.EXPO_PUBLIC_CONTROLLER_REG_COM,
  contact: process.env.EXPO_PUBLIC_CONTROLLER_CONTACT,
};

/** This build's controller identity, or the typed error of the first malformed value. */
export const controller: ControllerParse = parseControllerIdentity(controllerRaw);

/** The commit this build was made from (CI or EAS sets EXPO_PUBLIC_BUILD_SHA); 'dev' when unset, as on the web. */
export const buildSha: string = process.env.EXPO_PUBLIC_BUILD_SHA ?? 'dev';
