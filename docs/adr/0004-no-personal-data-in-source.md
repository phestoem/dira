# ADR 0004: No Personal Data in Source

## Status
Accepted

## Context
Source repositories are long-lived and widely replicated, so sensitive content risk compounds over time.

## Decision
Do not store personal data in source code, committed fixtures, or repository-managed prompts.

## Consequences
- Privacy and compliance risk is reduced.
- Development requires synthetic, masked, or externalized data.
- Tooling and review need ongoing checks for accidental disclosure.
