# Domain shape (Stage 0.5 expand)

Adapters in `shape.js` present the settled vocabulary from `CONTEXT.md`:

- **source** — immutable intake (`presentSource`; dual-reads native `Source`, `InputQueue`, `DiaryEntry`)
- **entity** — `presentEntity`
- **event** — truth + lifecycle axes and visibility (`presentEvent`; legacy `archived` → visibility `archived`, lifecycle unset; legacy `active` → lifecycle unset until 01b sets it)
- **fact** — `presentFact`
- **link** — truth status (`presentLink`; maps legacy `suggested` → `proposed`)
- **entity attributes as facts** — `entityAttributeFacts`: a confirmed entity's birth date, death date and kind read as confirmed facts citing the entity (decision for ticket 02, until cutover); proposed/rejected/merged/archived entities yield none

Existing Home/advisor paths are unchanged. Ticket **01b** migrates prod data; later tickets write through this contract.

## Operations (ticket 02, `../operations/`)
Pure code, no model: `resolveSubjects` (exact name/alias, the owner, kin words by confirmed kind or confirmed links to
the owner; several matches -> ask), `lookup` (confirmed facts + `entityAttributeFacts`, grouped by value; pending
proposals with another value), `citeSources` (sources oldest first; entity pages), `answerLookup` (templates in
`templates.js`). Nothing answers -> `fall_through` to the old path.
