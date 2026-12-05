import assert from "node:assert/strict";
import test from "node:test";
import { isCountStatement } from "../src/services/graph/familyStatement.js";

test("a stated count of relatives with no names is a statement", () => {
  for (const text of ["I have four sisters", "I have 3 brothers.", "We have two children", "i have one daughter", "I have five kids"]) {
    assert.equal(isCountStatement(text), true, text);
  }
});

test("questions, feelings and named people are not count statements", () => {
  for (const text of ["How many sisters do I have?", "Do I have four sisters?", "I have four sisters?", "who are my sisters", "I love my sisters", "I have a meeting with two brothers from the bank", ""]) {
    assert.equal(isCountStatement(text), false, text);
  }
});
