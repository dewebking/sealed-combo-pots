//! Canonical commitment preimage. The TypeScript client in
//! `packages/core/src/commitment.ts` must hash the same bytes.
//!
//! ```text
//! "SCP1"            4 bytes
//! pot_id            u64 big-endian
//! player strkey     56 bytes (G... or C...)
//! pick_count        u8
//! picks             pick_count bytes, 1 = Yes, 0 = No
//! salt              32 bytes
//! ```
//!
//! SHA-256 of that preimage is the commitment. The player address is inside
//! the hash so one player's seal cannot be replayed by another account, and
//! the pot id binds the seal to a single pot.

use crate::Error;
use soroban_sdk::{panic_with_error, Address, Bytes, BytesN, Env, Vec};

pub(crate) fn commitment(
    env: &Env,
    pot_id: u64,
    player: &Address,
    picks: &Vec<bool>,
    salt: &BytesN<32>,
) -> BytesN<32> {
    let mut preimage = Bytes::new(env);
    preimage.append(&Bytes::from_slice(env, b"SCP1"));
    preimage.append(&Bytes::from_array(env, &pot_id.to_be_bytes()));

    let player_bytes = player.to_string().to_bytes();
    if player_bytes.len() != 56 {
        panic_with_error!(env, Error::BadPlayer);
    }
    preimage.append(&player_bytes);

    let n = picks.len();
    if n == 0 || n > 4 {
        panic_with_error!(env, Error::BadPickCount);
    }
    preimage.push_back(n as u8);
    for i in 0..n {
        preimage.push_back(if picks.get(i).unwrap() { 1 } else { 0 });
    }
    preimage.append(&Bytes::from_array(env, &salt.to_array()));
    env.crypto().sha256(&preimage).to_bytes()
}

pub(crate) fn mask_from_picks(env: &Env, picks: &Vec<bool>) -> u32 {
    let n = picks.len();
    if n > 4 {
        panic_with_error!(env, Error::BadPickCount);
    }
    let mut mask = 0u32;
    for i in 0..n {
        if picks.get(i).unwrap() {
            mask |= 1u32 << i;
        }
    }
    mask
}
