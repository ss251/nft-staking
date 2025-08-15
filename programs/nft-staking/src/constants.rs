use anchor_lang::prelude::*;

#[constant]
pub const STAKE_CONFIG_SEED: &[u8] = b"stake_config";

#[constant]
pub const USER_ACCOUNT_SEED: &[u8] = b"user_account";

#[constant]
pub const STAKE_ACCOUNT_SEED: &[u8] = b"stake_account";

// Reward rate: points per day per NFT staked
pub const DEFAULT_REWARD_RATE: u64 = 10; // 10 points per day

// Minimum stake duration (in seconds)
pub const MIN_STAKE_DURATION: i64 = 1; // 1 second for testing

// Maximum NFTs per user
pub const MAX_NFTS_PER_USER: usize = 50;