# Prod data change procedure

Agents never apply ad-hoc prod writes without this path. Schema changes go through migrations on the normal personal → merge → deploy flow.

**Data fixes:** (1) backup database + uploads; (2) dry run against **prod read-only**, listing exact `id` / old → new (dev may be stale); (3) your explicit yes to that list in that turn; (4) apply in one transaction matched by id **and** current value — if anything drifted since dry run, write nothing; (5) read-only verification + prod golden (family golden if people touched); (6) log changes, backup path, and commit in `PROGRESS.md`.

Agents **archive, never delete**, prod data or uploaded files. Read-only prod queries for investigation are allowed. Graph reset/rebuild on prod still requires an explicit ask in that turn.

## Status

Settled in grilling (agenda: prod data change procedure). Agenda complete.
