/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BUILD_SHA?: string;
  /** This build's number for the minimum-version check (C-PL-05, D-450); a whole number, 0 when unset. */
  readonly VITE_CLIENT_BUILD?: string;
  /** The backend URL, a public setting (ADR-015, WP-025). */
  readonly VITE_BACKEND_URL?: string;
  /** The backend's publishable (anonymous) key, a public setting; never a secret key (ADR-021, T-177). */
  readonly VITE_BACKEND_PUBLISHABLE_KEY?: string;
  /** The data controller's legal name (ADR-027); the placeholder `RitM` when unset (D-491). */
  readonly VITE_CONTROLLER_NAME?: string;
  /** The controller's fiscal code (CUI, ADR-027); the placeholder `12344567` when unset (D-491). */
  readonly VITE_CONTROLLER_CUI?: string;
  /** The controller's Trade Register number (Nr. Reg. Com., ADR-027); "în curs de înregistrare" when unset (D-491). */
  readonly VITE_CONTROLLER_REG_COM?: string;
  /** How a person reaches the controller about their data (LEG-01); a pending line when unset. */
  readonly VITE_CONTROLLER_CONTACT?: string;
}
