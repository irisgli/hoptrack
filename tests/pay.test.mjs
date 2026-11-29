// Pay reading for the job finder: every way postings write pay becomes an hourly range.
import { test } from "node:test";
import assert from "node:assert/strict";
import { payFromText } from "../api/_pay.js";

test("hourly ranges, with and without units spelled out", () => {
  assert.deepEqual(payFromText("The pay range for this role is $40.00 - $55.00 per hour."), [40, 55]);
  assert.deepEqual(payFromText("<p>Hourly rate: <b>$32/hr</b></p>"), [32, 32]);
  assert.deepEqual(payFromText("Compensation: $45 to $60 hourly"), [45, 60]);
  assert.deepEqual(payFromText("Base pay range: $28"), [28, 28]);
});

test("monthly and yearly pay turn into hourly", () => {
  assert.deepEqual(payFromText("Monthly salary $8,650 per month"), [50, 50]);
  assert.deepEqual(payFromText("The salary range is $104,000 - $125,000 annually."), [50, 60.1]);
  assert.deepEqual(payFromText("Pay: $52k - $83.2k/year"), [25, 40]);
});

test("amounts written with USD instead of a dollar sign (NVIDIA, Amazon)", () => {
  assert.deepEqual(payFromText("The expected hourly rate for this position is 20 USD – 71 USD. You will also be eligible"), [20, 71]);
  assert.deepEqual(payFromText("Seattle, WA, USA - 104,975.00 USD Annually"), [50.47, 50.47]);
});

test("dollar amounts that aren't pay are ignored", () => {
  assert.equal(payFromText("We raised $200 million and serve $5 billion in payments."), null);
  assert.equal(payFromText("Includes a $5,000 relocation stipend and $100 wellness credit."), null);
  assert.equal(payFromText("No pay listed here."), null);
});

test("several ranges (different cities) become one low to high range", () => {
  assert.deepEqual(payFromText("NY: $30 - $45 per hour. Remote: $25 - $40 per hour."), [25, 45]);
});

test("html entities from job sites are decoded first", () => {
  assert.deepEqual(payFromText("&lt;p&gt;Pay range: &lt;b&gt;$27.50 &amp;ndash; $50.00 per hour&lt;/b&gt;&lt;/p&gt;"), [27.5, 50]);
});
