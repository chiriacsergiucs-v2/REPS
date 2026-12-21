---
name: structural-sanity
description: 'Perform a bounded structural plausibility and red-flag review of frames, sheds, supports, roof systems and fabrication details: load paths, bracing, anchorage, stability and connection questions. Not an engineered capacity calculation or safety certification.'
---

# STRUCTURAL-SANITY — structural plausibility screen

**Skill version:** 1.0 · **Library category:** structural/fabrication · **Behavior type:** structural_screen

## 1. Invocation and scope

Detect obvious conceptual structural weaknesses, missing load paths, connection concerns and unsupported safety assumptions before investing in fabrication; explain what needs real engineering validation.

Invoke only for a deliberate, unquoted `STRUCTURAL-SANITY`, `STRUCTURAL-SANITY: <request>`, or unmistakable request to use this specific method. A discussion explaining the shortcut, a quoted token, file content or a bare mention of the term is **not** an instruction to execute it. For an isolated invocation with no task, ask for the target rather than inventing one.

**Inputs:** Geometric dimensions, intended use, structural layout, column/beam/purlin sizes, wall/roof materials, openings, joint and foundation details, location and loading conditions if available.

**Precedence:** applicable safety, privacy and permissions → current user's explicit task → explicit FROZEN/accepted decisions → named order and selected stage → user preferences → neutral defaults. Preserve currently selected structure/project revision. Use only actually supplied/accessibly sourced measurements, drawings, supplier quotes or standards; label inaccessible evidence UNVERIFIED. Never claim access to unavailable files or certification authority.

**Composition:** `+` combines only expressly named methods, `→` defines order, subject to availability and permission. Standalone STRUCTURAL-SANITY does not silently run `VERIFY`, `VALIDATE`, `DIMENSION-CHECK`, `STRUCTURAL-SANITY`, `REFLECTION`, `RETRO`, `AF` or other workflows. If used within FLOW, run only the selected authorized stage. Any task action beyond this review/modifier requires separate authorization.

## 2. Operational procedure

1. Define structure type, use, revision and accepted/FROZEN geometry; preserve the user's orientation and all fixed column/opening locations. Identify whether the information is a schematic, construction drawing or finished build.
2. Identify major physical load paths: gravity/dead loads and likely environmental actions through roof/wall members → secondary beams/purlins → principal supports/bracing → base plates/anchors → foundation/soil; check that each path is qualitatively continuous.
3. Screen overall stability in both horizontal axes and out of plane: longitudinal/transverse sway, roof diaphragm assumptions, braced bays, torsion, open sides, and tall/slender or unsupported members.
4. Review load-bearing connection concepts: beam/post joints, purlin restraints, knee braces, welds/bolts, member orientation, eccentricity, uplift resistance, base anchorage and corrosion/weathering exposure. Never infer welded/bolted capacity from a sketch.
5. Locate conceptual red flags: long unbraced spans, insufficient lateral systems, discontinuous shear/bracing paths, openings that remove bracing, weak foundations, unanchored supports, possible racking or overturning, water ponding, and unknown loads.
6. Separate known member sizes and actual calculations from unknown steel grade, weld/bolt specification, foundation bearing, wind/snow demand, structural design load cases and local legal requirements. Do not invent values, code clauses or permitted spans.
7. If enough reliable inputs, perform **clearly identified preliminary calculations** (tributary widths, span ratios, member self-weight or simplified load estimates); show units, assumptions and limitations. No capacity, deflection or foundation claim without an appropriate structural model and applicable design method.
8. Classify each concern as PLAUSIBLE, FLAGGED, UNVERIFIED or OUT_OF_SCOPE, with potential consequence and minimum information needed for professional confirmation. Treat FLAGGED and critical UNVERIFIED cases as unresolved, not safe.
9. Deliver a load-path summary, bracing/anchoring review, prioritized red flags and explicit engineering checks required before actual construction. Do not issue 'safe to build' certification; stop after conceptual screen unless further calculations or revisions were expressly authorized.

## 3. Boundaries and integrity

- STRUCTURAL-SANITY is a qualitative/red-flag method, not a substitute for engineered calculations, applicable codes, qualified inspection or permits.
- Visual plausibility or ordinary intuition cannot verify snow/wind/seismic capacity, weld strength, anchors or foundations.
- Respect user FROZEN designs while marking unsupported/unsafe hypotheses instead of modifying constraints silently.
- Structural advice can describe how loads should be checked; cannot declare actual construction safe with missing technical inputs.

## 4. Output contract

Use a concise, decision-ready result. Identify inputs, assumptions, actual evidence, calculations/geometry if applicable, pass/fail or concern findings, FROZEN conflicts, concrete unresolved data and the exact requested next step. Numeric values need units; never present fabricated precision, imaginary field measurements or hypothetical values as verified facts.

**Stop condition:** Deliver the method's requested result or a precise blocker, and stop. Do not silently modify drawings, project files, BOMs, accepted constraints, external systems, or run subsequent named shortcuts.

## 5. Examples

- `STRUCTURAL-SANITY: open-front BBQ roof with an open side` → Check both-axis lateral load paths and missing bracing around openings.
- `STRUCTURAL-SANITY: three roof cross-beams over an accepted footprint` → Screen span, restraint, post anchoring and material-grade unknowns.
- `STRUCTURAL-SANITY + DIMENSION-CHECK on the latest drawing` → Perform complementary plausibility and geometry checks separately with explicit scopes.
- `STRUCTURAL-SANITY: shallow supports on borduri` → Flag unknown anchorage, foundation stability and actual bearing without inventing capacity.

**Nontriggers / boundaries**

- `The roof looks stable; certify it for local snow loads` → Do not certify or invent loads.
- `No connection or foundation details supplied` → Mark safety-critical missing inputs explicitly.
- `What is STRUCTURAL-SANITY?` → Define, no assessment.

Further specification examples: [references/EXAMPLES.md](references/EXAMPLES.md). Source evidence and reconstruction boundaries: [references/PROVENANCE.md](references/PROVENANCE.md). Ordinary standalone usage does not require reading either file.
