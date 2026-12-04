# Date precision and currency

Dates store **(value, precision)** (`day`/`month`/`year`), optional **range** (start/end each with precision), and optional **approximate** flag. Relative phrases resolve from the source’s received-at in the account home timezone; keep the phrase as evidence and record the zone used. Never invent day/month; never treat received-at as happened-at.

Money stores amount + currency + direction (`paid`/`received`/`owed`) and original amount text as evidence. “Paid toward” counts a purchase once. Sums stay single-currency unless an explicit rate or confirmed FX fact exists. Default currency may pre-fill proposals only — never silent fill on confirmed facts.

## Status

Settled in grilling (agenda: date precision and currency).
