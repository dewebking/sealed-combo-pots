import assert from "node:assert/strict";
import test from "node:test";
import { NETWORKS, parseNetwork } from "./network.ts";

test("network defaults to testnet and names mainnet only when asked", () => {
  assert.equal(parseNetwork(undefined), "testnet");
  assert.equal(parseNetwork("TESTNET"), "testnet");
  assert.equal(parseNetwork("mainnet"), "mainnet");
  assert.equal(NETWORKS.testnet.friendbotUrl, "https://friendbot.stellar.org");
  assert.equal(NETWORKS.mainnet.friendbotUrl, null);
  assert.equal(NETWORKS.mainnet.usdc.sac, "");
  assert.match(NETWORKS.testnet.passphrase, /Test SDF Network/);
  assert.match(NETWORKS.mainnet.passphrase, /Public Global Stellar Network/);
});
