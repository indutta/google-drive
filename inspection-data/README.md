# Inspection Data (Datre)

Phone-first inspection app built on the **KNUCKLE (Sona) casting inspection flow chart**. Production planning is not part of it.

**Tabs:** Today · Flow · Castings · Approvals · More.

**Flow** follows the Datre inspection plan (source/INS_Inspection_Flow.xlsx: 10 stages, its limits) merged with the knuckle flow chart (charge check, melt log, shake-out, normalising / quenching / tempering with hardness), grouped by department: Pattern & core box · Moulding · Melting & pouring · Fettling · Heat treatment · Mechanical tests · Finished casting (NDT, machining, final inspection & packing). Each test is in sequence with its frequency (green) and acceptance (red); gates: Moulding OK? · Chemistry in spec? · Hardness in spec? · Tests pass? · All OK?

Limits come from the inspection plan; where the plan has none, the knuckle sheet's recorded range is used and flagged "criteria assumed – confirm". A failed check raises an NCR with the actions from the chart (rework / reject).
Approvals (Inspector → QC Manager → Factory Head) apply to each stage; release / reject by QA.

**Settings → Enter Sona knuckle data** enters the sheet's values for the three heats as real records.

## Build
`python3 -I tools/build_flow.py` writes `plan.js` (plan limits + knuckle chart steps); `python3 tools/bundle.py` writes `inspection-data.html`, `artifact.html` and `gas/app.html` (Google Sheet version, see `gas/SETUP.md`).

## v8 – comfort layer
- **Enter** tab: pick the department → pick the heat / shift log / casting → one check per screen (frequency, method and acceptance shown, big numeric field, OK / Not OK buttons, “Save & next”, previous value as a hint). Stage sign-off appears when the last check is done.
- Bigger touch targets, one-hand layout, bottom tabs: Today · Enter · Tracker · Castings · More.
- Tracker → “Excel sheet” downloads the heat-wise sheet (CSV) for Excel.
- Settings → App version & updates. Records are stored separately from the app, so updating never erases them.
