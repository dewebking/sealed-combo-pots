import assert from "node:assert/strict";
import test from "node:test";
import { bytesToHex, commitmentHash } from "./commitment.ts";

test("commitment matches the Soroban golden vector", async () => {
  const hash = await commitmentHash(
    1n,
    "GCGV4O2DLAQGNYYVD5HUFX642NOVUT26OCCMXBOOZFTP5ZIHUH6Y3TU5",
    [true, false],
    new Uint8Array(32).fill(7),
  );
  assert.equal(
    bytesToHex(hash),
    "8530a345f76d52cce75ed3555afc0ad80818c15774db6b5741a64a26a49bcbf9",
  );
});
