# ADR 0002: Model Proposes, Human Confirms

## Status
Draft — to be settled in grilling

## Context
Automated suggestions are useful, but high-impact state changes need reliable control.

## Decision
Allow model-generated proposals, and require explicit human confirmation before final acceptance.

## Consequences
- Wrong automatic updates are less likely to become permanent.
- Review and approval steps become part of the normal workflow.
- The system keeps a clear boundary between draft and accepted state.
