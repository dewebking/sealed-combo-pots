import assert from "node:assert/strict";
import test from "node:test";
import { agree, auditHash, canonicalJson } from "./agreement.ts";

const trump = {
  conditionId: "0xdd22472e552920b8438158ea7238bfadfa4f736aa4cee91a6b86c39ead110917",
  outcomes: '["Yes", "No"]',
  outcomePrices: '["1", "0"]',
  umaResolutionStatus: "resolved",
  closed: true,
};

const harris = {
  conditionId: "0xc6485bb7ea46d7bb89beb9c91e7572ecfc72a6273789496f78bc5e989e4d1638",
  outcomes: '["Yes", "No"]',
  outcomePrices: '["0", "1"]',
  umaResolutionStatus: "resolved",
  closed: true,
};

test("resolved Yes and No markets agree across both sources", () => {
  assert.equal(
    agree(trump, [{ status: "resolved", price: "1000000000000000000" }]).decision,
    "yes",
  );
  assert.equal(agree(harris, [{ status: "resolved", price: "0" }]).decision, "no");
});

test("disagreement and 50/50 are not silently reported as a side", () => {
  assert.equal(
    agree(trump, [{ status: "resolved", price: "0" }]).decision,
    "wait",
  );
  const split = agree(
    { ...trump, outcomePrices: '["0.5", "0.5"]' },
    [{ status: "resolved", price: "500000000000000000" }],
  );
  assert.equal(split.decision, "void");
});

test("audit hash is stable", async () => {
  const { audit } = agree(trump, [
    { status: "resolved", price: "1000000000000000000", was_disputed: false, transaction_hash: "0xabc" },
  ]);
  assert.ok(audit);
  const first = await auditHash(audit);
  const second = await auditHash(JSON.parse(canonicalJson(audit)));
  assert.equal(first, second);
  assert.equal(first.length, 64);
});
