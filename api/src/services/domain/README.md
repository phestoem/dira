# Domain shape (Stage 0.5 expand)

Adapters in `shape.js` present the settled vocabulary from `CONTEXT.md`:

- **source** — immutable intake (`presentSource`; dual-reads native `Source`, `InputQueue`, `DiaryEntry`)
- **entity** — `presentEntity`
- **event** — truth + lifecycle axes and visibility (`presentEvent`; legacy `archived` → visibility `archived`, lifecycle unset; legacy `active` → lifecycle unset until 01b sets it)
- **fact** — `presentFact`
- **link** — truth status (`presentLink`; maps legacy `suggested` → `proposed`)

Existing Home/advisor paths are unchanged. Ticket **01b** migrates prod data; later tickets write through this contract.
