# Event and source are distinct

Intake is always stored as an immutable **source** (verbatim text or file, received-at). An **event** is something that happened or is planned (happened-at with day/month/year precision, never an invented day; status such as planned/done). A source can yield zero or more events, facts, and entity mentions; one event can cite many sources. Received-at and happened-at must not be conflated. Chosen over “event = the intake row” so the same purchase evidenced by two receipts is one event with two sources, and so non-event intakes (reflections, empty parses) still persist without forcing a fake occurrence.

## Status

Settled in grilling (agenda: event vs source input).
