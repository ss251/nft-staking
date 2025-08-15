use anchor_lang::prelude::*;

#[error_code]
pub enum StakingError {
    #[msg("NFT is already staked")]
    AlreadyStaked,
    
    #[msg("NFT is not staked")]
    NotStaked,
    
    #[msg("Invalid NFT owner")]
    InvalidOwner,
    
    #[msg("Maximum stake limit reached")]
    MaxStakeReached,
    
    #[msg("Staking is currently paused")]
    StakingPaused,
    
    #[msg("Minimum stake duration not met")]
    MinimumStakeDurationNotMet,
    
    #[msg("Invalid collection")]
    InvalidCollection,
    
    #[msg("Unauthorized")]
    Unauthorized,
    
    #[msg("Arithmetic overflow")]
    ArithmeticOverflow,
    
    #[msg("Invalid metadata")]
    InvalidMetadata,
    
    #[msg("No rewards to claim")]
    NoRewardsToClaim,
    
    #[msg("Collection not verified")]
    CollectionNotVerified,
}