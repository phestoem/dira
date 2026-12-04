# ADR 0003: Code Computes, Not Prompts

## Status
Draft — to be settled in grilling

## Context
Core logic must be consistent, testable, and explainable across runs.

## Decision
Use deterministic code for core computations; use model output as input or suggestion, not as the compute engine.

## Consequences
- Behavior is easier to test and debug.
- Output quality depends less on prompt variance.
- Some implementation effort moves from prompt design to application logic.
