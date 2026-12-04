# Issue tracker: Local Markdown

Issues and specs for this repo live as markdown files in `docs/tickets/`.

## Conventions

- One feature per directory: `docs/tickets/<feature-slug>/`
- The spec is `docs/tickets/<feature-slug>/spec.md`
- Implementation tickets are one file per ticket at `docs/tickets/<feature-slug>/issues/<NN>-<slug>.md`
- Blocking is declared in each ticket with a `Blocked by:` line

## When a skill says "publish to the issue tracker"

Create or update files under `docs/tickets/<feature-slug>/`.

## When a skill says "fetch the relevant ticket"

Read the referenced `docs/tickets/...` file path directly.
