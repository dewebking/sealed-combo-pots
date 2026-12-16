//! Sealed combo pots.
//!
//! A creator escrows a fixed-stake parlay over 2–4 binary legs. Players join
//! by depositing the stake and submitting only `SHA-256(picks || salt || player || pot)`.
//! After the join deadline they reveal. Unrevealed entries forfeit their stake
//! into the pot: a commit-reveal game without that penalty is a free option,
//! because a player can reveal only after seeing whether the ticket won.
//!
//! Winners are revealed entries that match every leg that is not void. They
//! split the pot equally and the creator receives the indivisible remainder.
//! If nobody wins, revealed players are refunded and forfeits go to the creator.
//! If the resolver never finishes, or every leg is void, every deposit is
//! refundable — a failure of the game, not of the players.
//!
//! The resolver is chosen per pot and is trusted to report Polymarket outcomes.
//! Reports are provisional until the challenge window ends. A challenge that
//! the resolver does not reconfirm voids that leg. The contract does not read
//! Polymarket; the off-chain resolver only submits when Gamma and the Data API
//! agree, and stores the SHA-256 of that source payload on the leg.

#![no_std]

mod commit;
mod types;

use commit::{commitment, mask_from_picks};
use soroban_sdk::{
    contract, contractimpl, panic_with_error, token, Address, BytesN, Env, String, Vec,
};
use types::*;

#[contract]
pub struct SealedComboPots;

#[contractimpl]
impl SealedComboPots {
    /// `token` is the SEP-41 contract used by every pot (testnet USDC SAC).
    /// `resolver` is the platform default advertised by `get_config`. Each pot
    /// still stores the resolver the creator actually selected.
    pub fn __constructor(env: Env, admin: Address, resolver: Address, token: Address) {
        admin.require_auth();
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Resolver, &resolver);
        env.storage().instance().set(&DataKey::Token, &token);
        env.storage().instance().set(&DataKey::NextPotId, &1u64);
        bump_instance(&env);
    }

    pub fn set_resolver(env: Env, new_resolver: Address) {
        let admin: Address = instance(&env, &DataKey::Admin);
        admin.require_auth();
        env.storage()
            .instance()
            .set(&DataKey::Resolver, &new_resolver);
        bump_instance(&env);
    }

    pub fn get_config(env: Env) -> Config {
        Config {
            admin: instance(&env, &DataKey::Admin),
            resolver: instance(&env, &DataKey::Resolver),
            token: instance(&env, &DataKey::Token),
            pot_count: next_id(&env).saturating_sub(1),
        }
    }

    pub fn create_pot(
        env: Env,
        creator: Address,
        resolver: Address,
        title: String,
        handle: String,
        condition_ids: Vec<BytesN<32>>,
        end_times: Vec<u64>,
        stake: i128,
        join_deadline: u64,
        reveal_deadline: u64,
        resolve_timeout: u64,
        challenge_window: u64,
    ) -> u64 {
        creator.require_auth();
        let now = env.ledger().timestamp();
        let n = condition_ids.len();
        if n < MIN_LEGS || n > MAX_LEGS || end_times.len() != n {
            panic_with_error!(&env, Error::BadLegCount);
        }
        if stake <= 0 {
            panic_with_error!(&env, Error::BadStake);
        }
        if title.len() == 0 || title.len() > 80 || handle.len() > 32 {
            panic_with_error!(&env, Error::BadString);
        }
        if challenge_window < MIN_CHALLENGE_WINDOW || challenge_window > MAX_CHALLENGE_WINDOW {
            panic_with_error!(&env, Error::BadDeadlines);
        }
        if !(now < join_deadline
            && join_deadline < reveal_deadline
            && reveal_deadline.saturating_add(challenge_window) < resolve_timeout
            && resolve_timeout <= now.saturating_add(MAX_HORIZON))
        {
            panic_with_error!(&env, Error::BadDeadlines);
        }

        let mut legs: Vec<Leg> = Vec::new(&env);
        for i in 0..n {
            let condition_id = condition_ids.get(i).unwrap();
            let end_time = end_times.get(i).unwrap();
            if end_time == 0 || end_time > resolve_timeout {
                panic_with_error!(&env, Error::BadDeadlines);
            }
            for j in 0..i {
                if legs.get(j).unwrap().condition_id == condition_id {
                    panic_with_error!(&env, Error::DuplicateLeg);
                }
            }
            legs.push_back(Leg {
                condition_id,
                end_time,
                outcome: Outcome::Pending,
                reported: false,
                challenged: false,
                resolver_acked: false,
                audit_hash: BytesN::from_array(&env, &[0u8; 32]),
            });
        }

        let pot_id = next_id(&env);
        env.storage()
            .instance()
            .set(&DataKey::NextPotId, &(pot_id + 1));
        let pot = Pot {
            creator: creator.clone(),
            resolver: resolver.clone(),
            title,
            handle,
            legs,
            stake,
            join_deadline,
            reveal_deadline,
            resolve_timeout,
            challenge_window,
            challenge_end: 0,
            entrant_count: 0,
            status: Status::Open,
            settlement: Settlement::None,
            share: 0,
            remainder: 0,
            winner_count: 0,
            remainder_claimed: false,
        };
        save_pot(&env, pot_id, &pot);
        env.storage()
            .persistent()
            .set(&DataKey::Entrants(pot_id), &Vec::<Address>::new(&env));
        bump_persistent(&env, &DataKey::Entrants(pot_id));
        bump_instance(&env);
        PotCreated {
            pot_id,
            creator,
            resolver,
            stake,
            leg_count: n,
            join_deadline,
            reveal_deadline,
        }
        .publish(&env);
        pot_id
    }

    pub fn join(env: Env, pot_id: u64, player: Address, commitment: BytesN<32>) {
        player.require_auth();
        let mut pot = load_pot(&env, pot_id);
        require_open(&env, &pot);
        let now = env.ledger().timestamp();
        if now >= pot.join_deadline {
            panic_with_error!(&env, Error::JoinClosed);
        }
        let key = DataKey::Entry(pot_id, player.clone());
        if env.storage().persistent().has(&key) {
            panic_with_error!(&env, Error::AlreadyJoined);
        }
        if pot.entrant_count >= MAX_ENTRANTS {
            panic_with_error!(&env, Error::PotFull);
        }

        token::Client::new(&env, &token_id(&env)).transfer(
            &player,
            &env.current_contract_address(),
            &pot.stake,
        );

        env.storage().persistent().set(
            &key,
            &Entry {
                commitment: commitment.clone(),
                revealed: false,
                picks: None,
                claimed: false,
            },
        );
        bump_persistent(&env, &key);
        let mut entrants: Vec<Address> = env
            .storage()
            .persistent()
            .get(&DataKey::Entrants(pot_id))
            .unwrap_or(Vec::new(&env));
        entrants.push_back(player.clone());
        env.storage()
            .persistent()
            .set(&DataKey::Entrants(pot_id), &entrants);
        bump_persistent(&env, &DataKey::Entrants(pot_id));
        pot.entrant_count += 1;
        save_pot(&env, pot_id, &pot);
        Joined {
            pot_id,
            player,
            commitment,
        }
        .publish(&env);
    }

    pub fn reveal(env: Env, pot_id: u64, player: Address, picks: Vec<bool>, salt: BytesN<32>) {
        player.require_auth();
        let pot = load_pot(&env, pot_id);
        require_open(&env, &pot);
        let now = env.ledger().timestamp();
        if now < pot.join_deadline || now > pot.reveal_deadline {
            panic_with_error!(&env, Error::RevealClosed);
        }
        if picks.len() != pot.legs.len() {
            panic_with_error!(&env, Error::BadPickCount);
        }
        let key = DataKey::Entry(pot_id, player.clone());
        let mut entry: Entry = env
            .storage()
            .persistent()
            .get(&key)
            .unwrap_or_else(|| panic_with_error!(&env, Error::NotJoined));
        if entry.revealed {
            panic_with_error!(&env, Error::AlreadyRevealed);
        }
        let got = commitment(&env, pot_id, &player, &picks, &salt);
        if got != entry.commitment {
            panic_with_error!(&env, Error::BadReveal);
        }
        let picks_mask = mask_from_picks(&env, &picks);
        entry.revealed = true;
        entry.picks = Some(picks_mask);
        env.storage().persistent().set(&key, &entry);
        bump_persistent(&env, &key);
        bump_pot_ttl(&env, pot_id);
        Revealed {
            pot_id,
            player,
            picks_mask,
        }
        .publish(&env);
    }

    /// Provisional. Allowed after the reveal deadline and the leg's end time,
    /// until the challenge window closes. The completing report opens the
    /// challenge window and must leave that window inside `resolve_timeout`.
    pub fn report_leg(env: Env, pot_id: u64, index: u32, outcome: Outcome, audit_hash: BytesN<32>) {
        let mut pot = load_pot(&env, pot_id);
        require_open(&env, &pot);
        pot.resolver.require_auth();
        if audit_hash == BytesN::from_array(&env, &[0u8; 32]) || outcome == Outcome::Pending {
            panic_with_error!(&env, Error::BadAudit);
        }
        if index >= pot.legs.len() {
            panic_with_error!(&env, Error::BadLeg);
        }
        let now = env.ledger().timestamp();
        if now <= pot.reveal_deadline || now >= pot.resolve_timeout {
            panic_with_error!(&env, Error::ReportClosed);
        }
        if pot.challenge_end != 0 && now >= pot.challenge_end {
            panic_with_error!(&env, Error::ReportClosed);
        }
        let mut legs = pot.legs.clone();
        let mut leg = legs.get(index).unwrap();
        if now < leg.end_time {
            panic_with_error!(&env, Error::EndTimeNotReached);
        }
        leg.outcome = outcome;
        leg.reported = true;
        leg.resolver_acked = true;
        leg.audit_hash = audit_hash.clone();
        legs.set(index, leg);
        pot.legs = legs;
        if all_reported(&pot) && pot.challenge_end == 0 {
            let end = now.saturating_add(pot.challenge_window);
            if end > pot.resolve_timeout {
                panic_with_error!(&env, Error::TooLateToReport);
            }
            pot.challenge_end = end;
        }
        save_pot(&env, pot_id, &pot);
        LegReported {
            pot_id,
            index,
            outcome: outcome.code(),
            audit_hash,
        }
        .publish(&env);
    }

    /// One challenge per leg, during the window. The resolver must report the
    /// leg again or finalize voids it. Silence voids the leg; a reconfirm
    /// keeps the resolver's outcome. Players cannot unilaterally delete a leg.
    pub fn challenge_leg(env: Env, pot_id: u64, index: u32, challenger: Address) {
        challenger.require_auth();
        let mut pot = load_pot(&env, pot_id);
        require_open(&env, &pot);
        if pot.challenge_end == 0 {
            panic_with_error!(&env, Error::ChallengeClosed);
        }
        let now = env.ledger().timestamp();
        if now >= pot.challenge_end {
            panic_with_error!(&env, Error::ChallengeClosed);
        }
        if index >= pot.legs.len() {
            panic_with_error!(&env, Error::BadLeg);
        }
        let mut legs = pot.legs.clone();
        let mut leg = legs.get(index).unwrap();
        if !leg.reported || leg.challenged {
            panic_with_error!(&env, Error::AlreadyChallenged);
        }
        leg.challenged = true;
        leg.resolver_acked = false;
        legs.set(index, leg);
        pot.legs = legs;
        save_pot(&env, pot_id, &pot);
        LegChallenged {
            pot_id,
            index,
            challenger,
        }
        .publish(&env);
    }

    pub fn finalize(env: Env, pot_id: u64) {
        let mut pot = load_pot(&env, pot_id);
        require_open(&env, &pot);
        if !all_reported(&pot) || pot.challenge_end == 0 {
            panic_with_error!(&env, Error::NotReady);
        }
        if env.ledger().timestamp() < pot.challenge_end {
            panic_with_error!(&env, Error::NotReady);
        }
        freeze_unacked(&mut pot);
        let entrants = entrants(&env, pot_id);
        let total = total_stake(&env, &pot);
        if every_leg_void(&pot) {
            pot.settlement = Settlement::RefundAll;
            pot.share = 0;
            pot.remainder = 0;
            pot.winner_count = 0;
        } else {
            let mut winners = 0u32;
            let mut revealed = 0u32;
            for i in 0..entrants.len() {
                let player = entrants.get(i).unwrap();
                let entry = load_entry(&env, pot_id, &player);
                if entry.revealed {
                    revealed += 1;
                }
                if is_winner(&pot, &entry) {
                    winners += 1;
                }
            }
            if winners == 0 {
                let refunded = pot
                    .stake
                    .checked_mul(revealed as i128)
                    .unwrap_or_else(|| panic_with_error!(&env, Error::Overflow));
                pot.settlement = Settlement::RefundRevealed;
                pot.share = 0;
                pot.remainder = total - refunded;
                pot.winner_count = 0;
            } else {
                let n = winners as i128;
                pot.settlement = Settlement::Winners;
                pot.share = total / n;
                pot.remainder = total % n;
                pot.winner_count = winners;
            }
        }
        pot.status = Status::Finalized;
        let mode = pot.settlement.code();
        let winner_count = pot.winner_count;
        let share = pot.share;
        let remainder = pot.remainder;
        save_pot(&env, pot_id, &pot);
        Finalized {
            pot_id,
            mode,
            winner_count,
            share,
            remainder,
        }
        .publish(&env);
    }

    /// Permissionless escape hatch. If the resolver has not reported every leg
    /// by `resolve_timeout`, anyone can void the pot. Claims then refund every
    /// deposit, including entries that never revealed.
    pub fn void_unresolved(env: Env, pot_id: u64) {
        let mut pot = load_pot(&env, pot_id);
        require_open(&env, &pot);
        if env.ledger().timestamp() < pot.resolve_timeout || all_reported(&pot) {
            panic_with_error!(&env, Error::NotVoidable);
        }
        pot.status = Status::Voided;
        pot.settlement = Settlement::RefundAll;
        pot.share = 0;
        pot.remainder = 0;
        pot.winner_count = 0;
        save_pot(&env, pot_id, &pot);
        PotVoided { pot_id }.publish(&env);
    }

    /// Pays `account` whatever that account is owed. The destination is the
    /// argument, so this does not need their signature and cannot be redirected.
    /// A second call reverts.
    pub fn claim(env: Env, pot_id: u64, account: Address) -> i128 {
        let mut pot = load_pot(&env, pot_id);
        if pot.settlement == Settlement::None {
            panic_with_error!(&env, Error::NothingToClaim);
        }
        let key = DataKey::Entry(pot_id, account.clone());
        let mut entry: Option<Entry> = env.storage().persistent().get(&key);
        let mut amount: i128 = 0;
        if let Some(ref mut entry) = entry {
            let owed = player_owed(&pot, entry);
            if owed > 0 && !entry.claimed {
                entry.claimed = true;
                amount += owed;
                env.storage().persistent().set(&key, entry);
                bump_persistent(&env, &key);
            }
        }
        if account == pot.creator && pot.remainder > 0 && !pot.remainder_claimed {
            amount += pot.remainder;
            pot.remainder_claimed = true;
        }
        if amount <= 0 {
            panic_with_error!(&env, Error::NothingToClaim);
        }
        save_pot(&env, pot_id, &pot);
        token::Client::new(&env, &token_id(&env)).transfer(
            &env.current_contract_address(),
            &account,
            &amount,
        );
        Claimed {
            pot_id,
            account,
            amount,
        }
        .publish(&env);
        amount
    }

    pub fn get_pot(env: Env, pot_id: u64) -> Pot {
        load_pot(&env, pot_id)
    }

    pub fn get_entry(env: Env, pot_id: u64, player: Address) -> Entry {
        load_entry(&env, pot_id, &player)
    }

    pub fn get_entries(env: Env, pot_id: u64) -> Vec<EntryView> {
        let _ = load_pot(&env, pot_id);
        let entrants = entrants(&env, pot_id);
        let mut out = Vec::new(&env);
        for i in 0..entrants.len() {
            let player = entrants.get(i).unwrap();
            let entry = load_entry(&env, pot_id, &player);
            out.push_back(EntryView {
                player,
                commitment: entry.commitment,
                revealed: entry.revealed,
                picks: entry.picks,
                claimed: entry.claimed,
            });
        }
        out
    }

    pub fn phase(env: Env, pot_id: u64) -> Phase {
        let pot = load_pot(&env, pot_id);
        match pot.status {
            Status::Voided => return Phase::Voided,
            Status::Finalized => return Phase::Finalized,
            Status::Open => {}
        }
        let now = env.ledger().timestamp();
        if now < pot.join_deadline {
            Phase::Joining
        } else if now <= pot.reveal_deadline {
            Phase::Revealing
        } else if !all_reported(&pot) {
            if now >= pot.resolve_timeout {
                Phase::Expired
            } else {
                Phase::AwaitingReport
            }
        } else if now < pot.challenge_end {
            Phase::Challenge
        } else {
            Phase::Ready
        }
    }
}

fn instance<T: soroban_sdk::TryFromVal<Env, soroban_sdk::Val>>(env: &Env, key: &DataKey) -> T {
    env.storage()
        .instance()
        .get(key)
        .unwrap_or_else(|| panic_with_error!(env, Error::NoSuchPot))
}

fn token_id(env: &Env) -> Address {
    instance(env, &DataKey::Token)
}

fn next_id(env: &Env) -> u64 {
    env.storage()
        .instance()
        .get(&DataKey::NextPotId)
        .unwrap_or(1)
}

fn load_pot(env: &Env, pot_id: u64) -> Pot {
    env.storage()
        .persistent()
        .get(&DataKey::Pot(pot_id))
        .unwrap_or_else(|| panic_with_error!(env, Error::NoSuchPot))
}

fn save_pot(env: &Env, pot_id: u64, pot: &Pot) {
    env.storage().persistent().set(&DataKey::Pot(pot_id), pot);
    bump_pot_ttl(env, pot_id);
}

fn load_entry(env: &Env, pot_id: u64, player: &Address) -> Entry {
    env.storage()
        .persistent()
        .get(&DataKey::Entry(pot_id, player.clone()))
        .unwrap_or_else(|| panic_with_error!(env, Error::NotJoined))
}

fn entrants(env: &Env, pot_id: u64) -> Vec<Address> {
    env.storage()
        .persistent()
        .get(&DataKey::Entrants(pot_id))
        .unwrap_or(Vec::new(env))
}

fn require_open(env: &Env, pot: &Pot) {
    if pot.status != Status::Open {
        panic_with_error!(env, Error::AlreadyFinal);
    }
}

fn all_reported(pot: &Pot) -> bool {
    for i in 0..pot.legs.len() {
        if !pot.legs.get(i).unwrap().reported {
            return false;
        }
    }
    true
}

fn every_leg_void(pot: &Pot) -> bool {
    for i in 0..pot.legs.len() {
        if pot.legs.get(i).unwrap().outcome != Outcome::Void {
            return false;
        }
    }
    true
}

fn freeze_unacked(pot: &mut Pot) {
    let mut legs = pot.legs.clone();
    for i in 0..legs.len() {
        let mut leg = legs.get(i).unwrap();
        if leg.challenged && !leg.resolver_acked {
            leg.outcome = Outcome::Void;
            legs.set(i, leg);
        }
    }
    pot.legs = legs;
}

fn is_winner(pot: &Pot, entry: &Entry) -> bool {
    if !entry.revealed {
        return false;
    }
    let mask = match entry.picks {
        Some(mask) => mask,
        None => return false,
    };
    let mut any_live = false;
    for i in 0..pot.legs.len() {
        let yes = match pot.legs.get(i).unwrap().outcome {
            Outcome::Void => continue,
            Outcome::Yes => true,
            Outcome::No => false,
            Outcome::Pending => return false,
        };
        any_live = true;
        let picked_yes = ((mask >> i) & 1) == 1;
        if picked_yes != yes {
            return false;
        }
    }
    any_live
}

fn player_owed(pot: &Pot, entry: &Entry) -> i128 {
    if entry.claimed {
        return 0;
    }
    match pot.settlement {
        Settlement::RefundAll => pot.stake,
        Settlement::RefundRevealed => {
            if entry.revealed {
                pot.stake
            } else {
                0
            }
        }
        Settlement::Winners => {
            if is_winner(pot, entry) {
                pot.share
            } else {
                0
            }
        }
        Settlement::None => 0,
    }
}

fn total_stake(env: &Env, pot: &Pot) -> i128 {
    pot.stake
        .checked_mul(pot.entrant_count as i128)
        .unwrap_or_else(|| panic_with_error!(env, Error::Overflow))
}

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND);
}

fn bump_persistent(env: &Env, key: &DataKey) {
    env.storage()
        .persistent()
        .extend_ttl(key, TTL_THRESHOLD, TTL_EXTEND);
}

fn bump_pot_ttl(env: &Env, pot_id: u64) {
    bump_persistent(env, &DataKey::Pot(pot_id));
}

#[cfg(test)]
mod test;
