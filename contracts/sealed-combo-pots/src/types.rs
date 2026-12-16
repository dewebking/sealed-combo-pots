use soroban_sdk::{contracterror, contractevent, contracttype, Address, BytesN, String};

pub(crate) const MAX_ENTRANTS: u32 = 32;
pub(crate) const MIN_LEGS: u32 = 2;
pub(crate) const MAX_LEGS: u32 = 4;
pub(crate) const MIN_CHALLENGE_WINDOW: u64 = 1;
pub(crate) const MAX_CHALLENGE_WINDOW: u64 = 14 * 24 * 60 * 60;
pub(crate) const MAX_HORIZON: u64 = 60 * 24 * 60 * 60;
pub(crate) const LEDGERS_PER_DAY: u32 = 17_280;
pub(crate) const TTL_THRESHOLD: u32 = 7 * LEDGERS_PER_DAY;
pub(crate) const TTL_EXTEND: u32 = 90 * LEDGERS_PER_DAY;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyInitialized = 1,
    NotAdmin = 2,
    BadLegCount = 3,
    BadDeadlines = 4,
    BadStake = 5,
    BadString = 6,
    JoinClosed = 7,
    AlreadyJoined = 8,
    PotFull = 9,
    NotJoined = 10,
    RevealClosed = 11,
    AlreadyRevealed = 12,
    BadReveal = 13,
    BadPickCount = 14,
    NotResolver = 15,
    ReportClosed = 16,
    BadLeg = 17,
    AlreadyFinal = 18,
    ChallengeClosed = 19,
    NotReady = 20,
    NothingToClaim = 21,
    NotVoidable = 22,
    EndTimeNotReached = 23,
    TooLateToReport = 24,
    DuplicateLeg = 25,
    BadPlayer = 26,
    Overflow = 27,
    NoSuchPot = 28,
    BadAudit = 29,
    AlreadyChallenged = 30,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Outcome {
    Pending,
    Yes,
    No,
    Void,
}

impl Outcome {
    pub(crate) fn code(self) -> u32 {
        match self {
            Outcome::Pending => 0,
            Outcome::Yes => 1,
            Outcome::No => 2,
            Outcome::Void => 3,
        }
    }
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Status {
    Open,
    Finalized,
    Voided,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Settlement {
    None,
    /// At least one revealed entry matched every non-void leg.
    /// Winners split the whole pot equally. Remainder goes to the creator.
    Winners,
    /// The game resolved and nobody matched. Revealed players get their stake
    /// back. Unrevealed forfeits go to the creator.
    RefundRevealed,
    /// Timeout void, or every leg void. Every deposit is refundable.
    RefundAll,
}

impl Settlement {
    pub(crate) fn code(self) -> u32 {
        match self {
            Settlement::None => 0,
            Settlement::Winners => 1,
            Settlement::RefundRevealed => 2,
            Settlement::RefundAll => 3,
        }
    }
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Phase {
    Joining,
    Revealing,
    AwaitingReport,
    Challenge,
    Ready,
    Finalized,
    Voided,
    Expired,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Leg {
    pub condition_id: BytesN<32>,
    pub end_time: u64,
    pub outcome: Outcome,
    pub reported: bool,
    pub challenged: bool,
    /// True when the resolver's latest report is still standing. A challenge
    /// clears it. Finalize voids the leg if a challenge is still unacked.
    pub resolver_acked: bool,
    pub audit_hash: BytesN<32>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Entry {
    pub commitment: BytesN<32>,
    pub revealed: bool,
    /// None until reveal. Some(0) is a real all-No ticket, not a sealed one.
    pub picks: Option<u32>,
    pub claimed: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Pot {
    pub creator: Address,
    pub resolver: Address,
    pub title: String,
    pub handle: String,
    pub legs: soroban_sdk::Vec<Leg>,
    pub stake: i128,
    pub join_deadline: u64,
    pub reveal_deadline: u64,
    pub resolve_timeout: u64,
    pub challenge_window: u64,
    /// Ledger timestamp when the challenge window ends. 0 until every leg has
    /// a first report.
    pub challenge_end: u64,
    pub entrant_count: u32,
    pub status: Status,
    pub settlement: Settlement,
    pub share: i128,
    pub remainder: i128,
    pub winner_count: u32,
    pub remainder_claimed: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EntryView {
    pub player: Address,
    pub commitment: BytesN<32>,
    pub revealed: bool,
    pub picks: Option<u32>,
    pub claimed: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub admin: Address,
    pub resolver: Address,
    pub token: Address,
    pub pot_count: u64,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    Resolver,
    Token,
    NextPotId,
    Pot(u64),
    Entrants(u64),
    Entry(u64, Address),
}

#[contractevent(topics = ["scp", "pot_created"])]
#[derive(Clone)]
pub struct PotCreated {
    pub pot_id: u64,
    pub creator: Address,
    pub resolver: Address,
    pub stake: i128,
    pub leg_count: u32,
    pub join_deadline: u64,
    pub reveal_deadline: u64,
}

#[contractevent(topics = ["scp", "joined"])]
#[derive(Clone)]
pub struct Joined {
    pub pot_id: u64,
    pub player: Address,
    pub commitment: BytesN<32>,
}

#[contractevent(topics = ["scp", "revealed"])]
#[derive(Clone)]
pub struct Revealed {
    pub pot_id: u64,
    pub player: Address,
    pub picks_mask: u32,
}

#[contractevent(topics = ["scp", "leg_reported"])]
#[derive(Clone)]
pub struct LegReported {
    pub pot_id: u64,
    pub index: u32,
    pub outcome: u32,
    pub audit_hash: BytesN<32>,
}

#[contractevent(topics = ["scp", "leg_challenged"])]
#[derive(Clone)]
pub struct LegChallenged {
    pub pot_id: u64,
    pub index: u32,
    pub challenger: Address,
}

#[contractevent(topics = ["scp", "finalized"])]
#[derive(Clone)]
pub struct Finalized {
    pub pot_id: u64,
    pub mode: u32,
    pub winner_count: u32,
    pub share: i128,
    pub remainder: i128,
}

#[contractevent(topics = ["scp", "claimed"])]
#[derive(Clone)]
pub struct Claimed {
    pub pot_id: u64,
    pub account: Address,
    pub amount: i128,
}

#[contractevent(topics = ["scp", "pot_voided"])]
#[derive(Clone)]
pub struct PotVoided {
    pub pot_id: u64,
}
