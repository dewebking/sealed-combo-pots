#![cfg(test)]
extern crate std;

use super::*;
use crate::commit::commitment;
use crate::types::{Joined, Outcome, Phase, Settlement, Status, MAX_ENTRANTS};
use soroban_sdk::{
    testutils::{Address as _, Events, Ledger},
    token, vec, Address, BytesN, Env, Event, String,
};

const T0: u64 = 1_700_000_000;

struct Fx {
    env: Env,
    id: Address,
    token: Address,
    admin: Address,
    resolver: Address,
    creator: Address,
}

fn setup() -> Fx {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_protocol_version(30);
    env.ledger().set_sequence_number(100);
    env.ledger().set_timestamp(T0);
    env.ledger().set_max_entry_ttl(3_110_400);

    let admin = Address::generate(&env);
    let resolver = Address::generate(&env);
    let creator = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(token_admin);
    let token = sac.address();
    let id = env.register(
        SealedComboPots,
        (admin.clone(), resolver.clone(), token.clone()),
    );
    Fx {
        env,
        id,
        token,
        admin,
        resolver,
        creator,
    }
}

fn client(fx: &Fx) -> SealedComboPotsClient<'_> {
    SealedComboPotsClient::new(&fx.env, &fx.id)
}

fn token_client(fx: &Fx) -> token::Client<'_> {
    token::Client::new(&fx.env, &fx.token)
}

fn mint(fx: &Fx, to: &Address, amount: i128) {
    token::StellarAssetClient::new(&fx.env, &fx.token).mint(to, &amount);
}

fn cond(env: &Env, n: u8) -> BytesN<32> {
    let mut raw = [0u8; 32];
    raw[31] = n;
    BytesN::from_array(env, &raw)
}

fn salt(env: &Env, n: u8) -> BytesN<32> {
    let mut raw = [9u8; 32];
    raw[0] = n;
    BytesN::from_array(env, &raw)
}

fn zero(env: &Env) -> BytesN<32> {
    BytesN::from_array(env, &[0u8; 32])
}

fn title(env: &Env) -> String {
    String::from_str(env, "Trump and Harris")
}

fn handle(env: &Env) -> String {
    String::from_str(env, "enochthegr8te")
}

struct Windows {
    join: u64,
    reveal: u64,
    timeout: u64,
    challenge: u64,
    end: u64,
}

fn windows() -> Windows {
    Windows {
        join: T0 + 100,
        reveal: T0 + 200,
        timeout: T0 + 500,
        challenge: 50,
        end: T0,
    }
}

fn open_pot(fx: &Fx, stake: i128) -> u64 {
    let w = windows();
    client(fx).create_pot(
        &fx.creator,
        &fx.resolver,
        &title(&fx.env),
        &handle(&fx.env),
        &vec![&fx.env, cond(&fx.env, 1), cond(&fx.env, 2)],
        &vec![&fx.env, w.end, w.end],
        &stake,
        &w.join,
        &w.reveal,
        &w.timeout,
        &w.challenge,
    )
}

fn fund_join(fx: &Fx, pot: u64, player: &Address, picks: &soroban_sdk::Vec<bool>, salt_n: u8) {
    mint(fx, player, 1_000);
    let commitment = commitment(&fx.env, pot, player, picks, &salt(&fx.env, salt_n));
    client(fx).join(&pot, player, &commitment);
}

fn picks(env: &Env, a: bool, b: bool) -> soroban_sdk::Vec<bool> {
    vec![env, a, b]
}

fn at(fx: &Fx, ts: u64) {
    fx.env.ledger().set_timestamp(ts);
}

fn report_both(fx: &Fx, pot: u64, first: Outcome, second: Outcome) {
    let hash = salt(&fx.env, 7);
    client(fx).report_leg(&pot, &0, &first, &hash);
    client(fx).report_leg(&pot, &1, &second, &hash);
}

#[test]
fn creates_pot_and_rejects_bad_shapes() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    assert_eq!(pot, 1);
    let stored = client(&fx).get_pot(&pot);
    assert_eq!(stored.creator, fx.creator);
    assert_eq!(stored.resolver, fx.resolver);
    assert_eq!(stored.handle, handle(&fx.env));
    assert_eq!(stored.stake, 5);
    assert_eq!(stored.legs.len(), 2);
    assert_eq!(stored.legs.get(0).unwrap().outcome, Outcome::Pending);
    assert_eq!(client(&fx).phase(&pot), Phase::Joining);
    assert_eq!(client(&fx).get_config().token, fx.token);
    assert_eq!(client(&fx).get_config().admin, fx.admin);
    assert_eq!(client(&fx).get_config().pot_count, 1);

    let w = windows();
    let err = client(&fx).try_create_pot(
        &fx.creator,
        &fx.resolver,
        &title(&fx.env),
        &handle(&fx.env),
        &vec![&fx.env, cond(&fx.env, 1)],
        &vec![&fx.env, w.end],
        &5,
        &w.join,
        &w.reveal,
        &w.timeout,
        &w.challenge,
    );
    assert!(err.is_err());

    let err = client(&fx).try_create_pot(
        &fx.creator,
        &fx.resolver,
        &title(&fx.env),
        &handle(&fx.env),
        &vec![&fx.env, cond(&fx.env, 1), cond(&fx.env, 1)],
        &vec![&fx.env, w.end, w.end],
        &5,
        &w.join,
        &w.reveal,
        &w.timeout,
        &w.challenge,
    );
    assert!(err.is_err());

    let err = client(&fx).try_create_pot(
        &fx.creator,
        &fx.resolver,
        &title(&fx.env),
        &handle(&fx.env),
        &vec![&fx.env, cond(&fx.env, 1), cond(&fx.env, 2)],
        &vec![&fx.env, w.end, w.end],
        &0,
        &w.join,
        &w.reveal,
        &w.timeout,
        &w.challenge,
    );
    assert!(err.is_err());
}

#[test]
fn join_stores_hash_only_and_moves_tokens() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    let alice = Address::generate(&fx.env);
    let ticket = picks(&fx.env, true, false);
    fund_join(&fx, pot, &alice, &ticket, 1);

    let entry = client(&fx).get_entry(&pot, &alice);
    assert!(!entry.revealed);
    assert_eq!(entry.picks, None);
    assert_eq!(token_client(&fx).balance(&alice), 995);
    assert_eq!(token_client(&fx).balance(&fx.id), 5);
    assert_eq!(client(&fx).get_pot(&pot).entrant_count, 1);

    let err = client(&fx).try_join(&pot, &alice, &zero(&fx.env));
    assert!(err.is_err());
}

#[test]
fn commitment_binds_player_pot_picks_and_salt() {
    let fx = setup();
    let alice = Address::generate(&fx.env);
    let bob = Address::generate(&fx.env);
    let ticket = picks(&fx.env, true, false);
    let salt = salt(&fx.env, 1);
    let a = commitment(&fx.env, 1, &alice, &ticket, &salt);
    let b = commitment(&fx.env, 1, &bob, &ticket, &salt);
    let other_pot = commitment(&fx.env, 2, &alice, &ticket, &salt);
    let flipped = commitment(&fx.env, 1, &alice, &picks(&fx.env, true, true), &salt);
    let other_salt = commitment(&fx.env, 1, &alice, &ticket, &salt_n(&fx.env, 2));
    assert_ne!(a, b);
    assert_ne!(a, other_pot);
    assert_ne!(a, flipped);
    assert_ne!(a, other_salt);
}

fn salt_n(env: &Env, n: u8) -> BytesN<32> {
    salt(env, n)
}

#[test]
fn reveal_window_and_bad_seal() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    let alice = Address::generate(&fx.env);
    let ticket = picks(&fx.env, true, false);
    fund_join(&fx, pot, &alice, &ticket, 3);

    let err = client(&fx).try_reveal(&pot, &alice, &ticket, &salt(&fx.env, 3));
    assert!(err.is_err());

    at(&fx, T0 + 100);
    assert_eq!(client(&fx).phase(&pot), Phase::Revealing);
    client(&fx).reveal(&pot, &alice, &ticket, &salt(&fx.env, 3));
    let entry = client(&fx).get_entry(&pot, &alice);
    assert!(entry.revealed);
    assert_eq!(entry.picks, Some(0b01));

    let err = client(&fx).try_reveal(&pot, &alice, &ticket, &salt(&fx.env, 3));
    assert!(err.is_err());
}

#[test]
fn cannot_join_after_deadline_or_reveal_with_wrong_salt() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    let alice = Address::generate(&fx.env);
    let ticket = picks(&fx.env, true, false);
    fund_join(&fx, pot, &alice, &ticket, 3);
    at(&fx, T0 + 150);
    client(&fx).reveal(&pot, &alice, &ticket, &salt(&fx.env, 3));

    let bob = Address::generate(&fx.env);
    mint(&fx, &bob, 100);
    let err = client(&fx).try_join(
        &pot,
        &bob,
        &commitment(&fx.env, pot, &bob, &ticket, &salt(&fx.env, 4)),
    );
    assert!(err.is_err());

    // A second player who joined on time cannot reveal a different ticket.
    // Re-create that case on a fresh pot below.
    let fx = setup();
    let pot = open_pot(&fx, 5);
    let bob = Address::generate(&fx.env);
    let ticket = picks(&fx.env, false, true);
    fund_join(&fx, pot, &bob, &ticket, 4);
    at(&fx, T0 + 150);
    let err = client(&fx).try_reveal(&pot, &bob, &ticket, &salt(&fx.env, 9));
    assert!(err.is_err());
    let err = client(&fx).try_reveal(&pot, &bob, &picks(&fx.env, true, true), &salt(&fx.env, 4));
    assert!(err.is_err());
    assert!(!client(&fx).get_entry(&pot, &bob).revealed);
}

#[test]
fn unrevealed_stake_is_forfeited_to_the_winner() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    let alice = Address::generate(&fx.env);
    let carol = Address::generate(&fx.env);
    let winning = picks(&fx.env, true, false);
    fund_join(&fx, pot, &alice, &winning, 1);
    fund_join(&fx, pot, &carol, &winning, 2);
    at(&fx, T0 + 150);
    client(&fx).reveal(&pot, &alice, &winning, &salt(&fx.env, 1));
    // Carol stays sealed. That is the selective-reveal case: her stake is not an option.
    at(&fx, T0 + 201);
    assert_eq!(client(&fx).phase(&pot), Phase::AwaitingReport);
    report_both(&fx, pot, Outcome::Yes, Outcome::No);
    assert_eq!(client(&fx).phase(&pot), Phase::Challenge);
    at(&fx, T0 + 201 + 50);
    assert_eq!(client(&fx).phase(&pot), Phase::Ready);
    client(&fx).finalize(&pot);
    let stored = client(&fx).get_pot(&pot);
    assert_eq!(stored.settlement, Settlement::Winners);
    assert_eq!(stored.winner_count, 1);
    assert_eq!(stored.share, 10);
    assert_eq!(stored.remainder, 0);

    assert_eq!(client(&fx).claim(&pot, &alice), 10);
    assert_eq!(token_client(&fx).balance(&alice), 1_000 - 5 + 10);
    let err = client(&fx).try_claim(&pot, &alice);
    assert!(err.is_err());
    let err = client(&fx).try_claim(&pot, &carol);
    assert!(err.is_err());
    assert_eq!(token_client(&fx).balance(&fx.id), 0);
}

#[test]
fn winners_split_and_remainder_goes_to_creator() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    let alice = Address::generate(&fx.env);
    let bob = Address::generate(&fx.env);
    let carol = Address::generate(&fx.env);
    let yes_yes = picks(&fx.env, true, true);
    fund_join(&fx, pot, &alice, &yes_yes, 1);
    fund_join(&fx, pot, &bob, &yes_yes, 2);
    fund_join(&fx, pot, &carol, &picks(&fx.env, false, true), 3);
    at(&fx, T0 + 150);
    client(&fx).reveal(&pot, &alice, &yes_yes, &salt(&fx.env, 1));
    client(&fx).reveal(&pot, &bob, &yes_yes, &salt(&fx.env, 2));
    client(&fx).reveal(
        &pot,
        &carol,
        &picks(&fx.env, false, true),
        &salt(&fx.env, 3),
    );
    at(&fx, T0 + 201);
    report_both(&fx, pot, Outcome::Yes, Outcome::Yes);
    at(&fx, T0 + 260);
    client(&fx).finalize(&pot);
    let stored = client(&fx).get_pot(&pot);
    // 15 stroops, two winners: 7 each, 1 stroop to the creator.
    assert_eq!(stored.winner_count, 2);
    assert_eq!(stored.share, 7);
    assert_eq!(stored.remainder, 1);
    assert_eq!(client(&fx).claim(&pot, &alice), 7);
    assert_eq!(client(&fx).claim(&pot, &bob), 7);
    let err = client(&fx).try_claim(&pot, &carol);
    assert!(err.is_err());
    assert_eq!(client(&fx).claim(&pot, &fx.creator), 1);
    assert_eq!(token_client(&fx).balance(&fx.id), 0);
}

#[test]
fn no_winner_refunds_reveals_and_pays_forfeits_to_creator() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    let alice = Address::generate(&fx.env);
    let carol = Address::generate(&fx.env);
    fund_join(&fx, pot, &alice, &picks(&fx.env, false, false), 1);
    fund_join(&fx, pot, &carol, &picks(&fx.env, true, true), 2);
    at(&fx, T0 + 150);
    client(&fx).reveal(
        &pot,
        &alice,
        &picks(&fx.env, false, false),
        &salt(&fx.env, 1),
    );
    at(&fx, T0 + 201);
    report_both(&fx, pot, Outcome::Yes, Outcome::No);
    at(&fx, T0 + 260);
    client(&fx).finalize(&pot);
    let stored = client(&fx).get_pot(&pot);
    assert_eq!(stored.settlement, Settlement::RefundRevealed);
    assert_eq!(stored.remainder, 5);
    assert_eq!(client(&fx).claim(&pot, &alice), 5);
    let err = client(&fx).try_claim(&pot, &carol);
    assert!(err.is_err());
    assert_eq!(client(&fx).claim(&pot, &fx.creator), 5);
}

#[test]
fn void_leg_is_ignored_and_all_void_refunds_everyone() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    let alice = Address::generate(&fx.env);
    // Alice is wrong on leg 0 and right on leg 1. Leg 0 voids, so she wins.
    fund_join(&fx, pot, &alice, &picks(&fx.env, false, true), 1);
    at(&fx, T0 + 150);
    client(&fx).reveal(
        &pot,
        &alice,
        &picks(&fx.env, false, true),
        &salt(&fx.env, 1),
    );
    at(&fx, T0 + 201);
    report_both(&fx, pot, Outcome::Void, Outcome::Yes);
    at(&fx, T0 + 260);
    client(&fx).finalize(&pot);
    assert_eq!(client(&fx).get_pot(&pot).settlement, Settlement::Winners);
    assert_eq!(client(&fx).claim(&pot, &alice), 5);

    let fx = setup();
    let pot = open_pot(&fx, 5);
    let alice = Address::generate(&fx.env);
    let carol = Address::generate(&fx.env);
    fund_join(&fx, pot, &alice, &picks(&fx.env, true, true), 1);
    fund_join(&fx, pot, &carol, &picks(&fx.env, false, false), 2);
    at(&fx, T0 + 150);
    client(&fx).reveal(&pot, &alice, &picks(&fx.env, true, true), &salt(&fx.env, 1));
    at(&fx, T0 + 201);
    report_both(&fx, pot, Outcome::Void, Outcome::Void);
    at(&fx, T0 + 260);
    client(&fx).finalize(&pot);
    assert_eq!(client(&fx).get_pot(&pot).settlement, Settlement::RefundAll);
    assert_eq!(client(&fx).claim(&pot, &alice), 5);
    assert_eq!(client(&fx).claim(&pot, &carol), 5);
}

#[test]
fn challenge_without_reconfirm_voids_the_leg() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    let alice = Address::generate(&fx.env);
    let bob = Address::generate(&fx.env);
    // Both right on leg 1. Only Bob is right on leg 0 — until that leg is voided.
    fund_join(&fx, pot, &alice, &picks(&fx.env, false, true), 1);
    fund_join(&fx, pot, &bob, &picks(&fx.env, true, true), 2);
    at(&fx, T0 + 150);
    client(&fx).reveal(
        &pot,
        &alice,
        &picks(&fx.env, false, true),
        &salt(&fx.env, 1),
    );
    client(&fx).reveal(&pot, &bob, &picks(&fx.env, true, true), &salt(&fx.env, 2));
    at(&fx, T0 + 201);
    report_both(&fx, pot, Outcome::Yes, Outcome::Yes);
    client(&fx).challenge_leg(&pot, &0, &alice);
    assert!(
        !client(&fx)
            .get_pot(&pot)
            .legs
            .get(0)
            .unwrap()
            .resolver_acked
    );
    at(&fx, T0 + 260);
    client(&fx).finalize(&pot);
    let stored = client(&fx).get_pot(&pot);
    assert_eq!(stored.legs.get(0).unwrap().outcome, Outcome::Void);
    assert_eq!(stored.winner_count, 2);
    assert_eq!(stored.share, 5);
    assert_eq!(stored.remainder, 0);
}

#[test]
fn reconfirm_keeps_the_reported_outcome() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    let alice = Address::generate(&fx.env);
    let bob = Address::generate(&fx.env);
    fund_join(&fx, pot, &alice, &picks(&fx.env, false, true), 1);
    fund_join(&fx, pot, &bob, &picks(&fx.env, true, true), 2);
    at(&fx, T0 + 150);
    client(&fx).reveal(
        &pot,
        &alice,
        &picks(&fx.env, false, true),
        &salt(&fx.env, 1),
    );
    client(&fx).reveal(&pot, &bob, &picks(&fx.env, true, true), &salt(&fx.env, 2));
    at(&fx, T0 + 201);
    report_both(&fx, pot, Outcome::Yes, Outcome::Yes);
    client(&fx).challenge_leg(&pot, &0, &alice);
    client(&fx).report_leg(&pot, &0, &Outcome::Yes, &salt(&fx.env, 8));
    assert!(
        client(&fx)
            .get_pot(&pot)
            .legs
            .get(0)
            .unwrap()
            .resolver_acked
    );
    let err = client(&fx).try_challenge_leg(&pot, &0, &bob);
    assert!(err.is_err());
    at(&fx, T0 + 260);
    client(&fx).finalize(&pot);
    let stored = client(&fx).get_pot(&pot);
    assert_eq!(stored.legs.get(0).unwrap().outcome, Outcome::Yes);
    assert_eq!(stored.winner_count, 1);
    assert_eq!(client(&fx).claim(&pot, &bob), 10);
}

#[test]
fn stranger_cannot_report_and_early_report_fails() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    let err = client(&fx).try_report_leg(&pot, &0, &Outcome::Yes, &salt(&fx.env, 1));
    assert!(err.is_err());
    at(&fx, T0 + 201);
    // Resolver auth is mocked, so a direct call succeeds. Build a second
    // contract whose resolver is not the caller by checking require_auth via
    // the recorded auths after a successful report.
    client(&fx).report_leg(&pot, &0, &Outcome::Yes, &salt(&fx.env, 1));
    let auths = fx.env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, fx.resolver);
}

#[test]
fn timeout_void_refunds_everyone_including_unrevealed() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    let alice = Address::generate(&fx.env);
    let carol = Address::generate(&fx.env);
    fund_join(&fx, pot, &alice, &picks(&fx.env, true, false), 1);
    fund_join(&fx, pot, &carol, &picks(&fx.env, true, true), 2);
    at(&fx, T0 + 150);
    client(&fx).reveal(
        &pot,
        &alice,
        &picks(&fx.env, true, false),
        &salt(&fx.env, 1),
    );
    at(&fx, T0 + 500);
    assert_eq!(client(&fx).phase(&pot), Phase::Expired);
    let err = client(&fx).try_finalize(&pot);
    assert!(err.is_err());
    client(&fx).void_unresolved(&pot);
    assert_eq!(client(&fx).phase(&pot), Phase::Voided);
    assert_eq!(client(&fx).get_pot(&pot).settlement, Settlement::RefundAll);
    assert_eq!(client(&fx).claim(&pot, &alice), 5);
    assert_eq!(client(&fx).claim(&pot, &carol), 5);
    assert_eq!(token_client(&fx).balance(&fx.id), 0);
}

#[test]
fn cannot_void_once_every_leg_is_reported() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    at(&fx, T0 + 201);
    report_both(&fx, pot, Outcome::Yes, Outcome::No);
    at(&fx, T0 + 500);
    let err = client(&fx).try_void_unresolved(&pot);
    assert!(err.is_err());
    client(&fx).finalize(&pot);
    assert_eq!(client(&fx).get_pot(&pot).status, Status::Finalized);
}

#[test]
fn late_completing_report_is_rejected_then_timeout_works() {
    let fx = setup();
    let w = windows();
    // Window is 50s and the timeout is 80s after reveal, so a report in the
    // last part of the resolve window cannot open a full challenge period.
    let pot = client(&fx).create_pot(
        &fx.creator,
        &fx.resolver,
        &title(&fx.env),
        &handle(&fx.env),
        &vec![&fx.env, cond(&fx.env, 1), cond(&fx.env, 2)],
        &vec![&fx.env, w.end, w.end],
        &5,
        &w.join,
        &w.reveal,
        &(w.reveal + 80),
        &50,
    );
    at(&fx, w.reveal + 40);
    let err = client(&fx).try_report_leg(&pot, &0, &Outcome::Yes, &salt(&fx.env, 1));
    // The first leg does not complete the set, so it is still in time.
    assert!(err.is_ok());
    let err = client(&fx).try_report_leg(&pot, &1, &Outcome::No, &salt(&fx.env, 1));
    assert!(err.is_err());
    at(&fx, w.reveal + 80);
    client(&fx).void_unresolved(&pot);
    assert_eq!(client(&fx).phase(&pot), Phase::Voided);
}

#[test]
fn report_before_end_time_fails_and_pot_caps_entrants() {
    let fx = setup();
    let w = windows();
    let pot = client(&fx).create_pot(
        &fx.creator,
        &fx.resolver,
        &title(&fx.env),
        &handle(&fx.env),
        &vec![&fx.env, cond(&fx.env, 1), cond(&fx.env, 2)],
        &vec![&fx.env, T0 + 250, T0 + 250],
        &5,
        &w.join,
        &w.reveal,
        &w.timeout,
        &w.challenge,
    );
    at(&fx, T0 + 201);
    let err = client(&fx).try_report_leg(&pot, &0, &Outcome::Yes, &salt(&fx.env, 1));
    assert!(err.is_err());

    let fx = setup();
    let pot = open_pot(&fx, 1);
    for i in 0..MAX_ENTRANTS {
        let player = Address::generate(&fx.env);
        fund_join(
            &fx,
            pot,
            &player,
            &picks(&fx.env, true, false),
            (i as u8) + 1,
        );
    }
    let extra = Address::generate(&fx.env);
    mint(&fx, &extra, 10);
    let err = client(&fx).try_join(
        &pot,
        &extra,
        &commitment(
            &fx.env,
            pot,
            &extra,
            &picks(&fx.env, true, false),
            &salt(&fx.env, 99),
        ),
    );
    assert!(err.is_err());
}

#[test]
fn creator_who_also_plays_is_paid_once() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    let winning = picks(&fx.env, true, false);
    fund_join(&fx, pot, &fx.creator, &winning, 1);
    let carol = Address::generate(&fx.env);
    fund_join(&fx, pot, &carol, &winning, 2);
    at(&fx, T0 + 150);
    client(&fx).reveal(&pot, &fx.creator, &winning, &salt(&fx.env, 1));
    at(&fx, T0 + 201);
    report_both(&fx, pot, Outcome::Yes, Outcome::No);
    at(&fx, T0 + 260);
    client(&fx).finalize(&pot);
    // Creator is the only reveal and the only winner: share 10, remainder 0.
    assert_eq!(client(&fx).claim(&pot, &fx.creator), 10);
    let err = client(&fx).try_claim(&pot, &fx.creator);
    assert!(err.is_err());
}

#[test]
fn admin_can_rotate_the_default_resolver_without_touching_open_pots() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    let next = Address::generate(&fx.env);
    client(&fx).set_resolver(&next);
    assert_eq!(client(&fx).get_config().resolver, next);
    assert_eq!(client(&fx).get_pot(&pot).resolver, fx.resolver);
}

#[test]
fn golden_commitment_vector() {
    let env = Env::default();
    let player = Address::from_str(
        &env,
        "GCGV4O2DLAQGNYYVD5HUFX642NOVUT26OCCMXBOOZFTP5ZIHUH6Y3TU5",
    );
    let picks = vec![&env, true, false];
    let salt = BytesN::from_array(&env, &[7u8; 32]);
    let hash = commitment(&env, 1, &player, &picks, &salt);
    let mut hex = std::string::String::new();
    for byte in hash.to_array() {
        hex.push_str(&std::format!("{byte:02x}"));
    }
    // Locked against packages/core. pot 1, Yes/No, salt 0x07 * 32.
    assert_eq!(
        hex,
        "8530a345f76d52cce75ed3555afc0ad80818c15774db6b5741a64a26a49bcbf9"
    );
}

#[test]
fn join_emits_a_sealed_event() {
    let fx = setup();
    let pot = open_pot(&fx, 5);
    let alice = Address::generate(&fx.env);
    let ticket = picks(&fx.env, true, false);
    fund_join(&fx, pot, &alice, &ticket, 1);
    let commitment = commitment(&fx.env, pot, &alice, &ticket, &salt(&fx.env, 1));
    assert_eq!(
        fx.env.events().all().filter_by_contract(&fx.id),
        [Joined {
            pot_id: pot,
            player: alice,
            commitment,
        }
        .to_xdr(&fx.env, &fx.id)]
    );
}
