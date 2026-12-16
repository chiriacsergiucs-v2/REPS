// Romanian keys of the security hardening (FLOW 12 wave C; WP-071). Kept in its own table so parallel work does not
// collide; merged into `ro`. Both keys are "proposed here": the FLOW 05 copy register has no text for the frame refusal
// (TH-026, T-188), so they are listed for the copy review (docs/gaps.md G-081).
export const roSecurity = {
  /** proposed here: the h1 shown instead of the app when it is opened inside another page's frame (T-188). */
  'security.framed.title': 'Ritm nu se deschide în interiorul altei pagini.',
  /** proposed here: the explanation under it. */
  'security.framed.body': 'Pentru siguranța datelor tale, deschide Ritm direct, în propria filă a browserului.',
} as const satisfies Record<string, string>;
