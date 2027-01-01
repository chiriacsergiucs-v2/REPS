# Watercolor layout rules (owner decision 2027-01-01)

Source: Stitch project 9898912887621357857 ("Reps Watercolor – all screens"), design system "Reps"
(assets/dacc031bc71b42f0938bfc6dc0d414b3), and the six screens of project 902843630967062324. The owner asked for the
UI audit fixes to follow it. Where a value here fails WCAG 2.1 AA or an audit finding, the rule below says which wins.

## Surfaces and sections
- Every titled block is one card: white surface (dark theme: surface token), radius 28px, padding 24px (compact tiles 16px),
  soft blue halo shadow. Never a bare heading over bare rows.
- 32px between sections, 8px between stacked items, 16px gutter. Card and page must be clearly separable: halo plus a
  1px hairline that is visible (the Stitch hairline alone is too faint; visibility wins).
- Lists live inside a card, rows separated by 1px dividers, row padding 16px. A long list shows at most 10 rows, then
  "Arată mai multe".
- Section headings are larger than body text (18px, 600, Plus Jakarta Sans).

## Width and alignment
- One content width for all screens, centred in the available column on tablet and desktop.
- Side margin 20px on phone.

## Controls
- One primary action per screen: full-width gradient pill. Secondary: white pill with blue hairline and blue text.
  Ghost: blue text, never plain ink text.
- Buttons in one group have the same width and height and at least 8px between them.
- Navigation to another screen is a list row with a chevron, not a button.
- Selected chips: light blue fill, blue text and border. Short choice sets are wrapped chips, not a column of radios.
- Disabled controls keep readable text.
- One back control per screen.

## Text
- Sentence case everywhere; no uppercase transform.
- Minimum 12px; anything carrying information is 13px or larger (Stitch's 11px label is not used: accessibility wins).
- Headings Plus Jakarta Sans, body Inter, tabular numbers for metrics.
