use anchor_lang::prelude::*;

use crate::{
    constants::*,
    error::StakingError,
    state::{StakeAccount, StakeConfig, UserAccount},
};

#[derive(Accounts)]
pub struct Claim<'info> {
    #[account(mut)]
    pub user: Signer<'info>,
    
    #[account(
        mut,
        seeds = [USER_ACCOUNT_SEED, user.key().as_ref()],
        bump = user_account.bump,
        constraint = user_account.owner == user.key() @ StakingError::Unauthorized,
    )]
    pub user_account: Account<'info, UserAccount>,
    
    #[account(
        seeds = [STAKE_CONFIG_SEED],
        bump = stake_config.bump,
    )]
    pub stake_config: Account<'info, StakeConfig>,
    
    #[account(
        mut,
        seeds = [STAKE_ACCOUNT_SEED, nft_mint.key().as_ref()],
        bump = stake_account.bump,
        constraint = stake_account.owner == user.key() @ StakingError::Unauthorized,
    )]
    pub stake_account: Account<'info, StakeAccount>,
    
    /// CHECK: Validated through stake_account
    pub nft_mint: UncheckedAccount<'info>,
}

impl<'info> Claim<'info> {
    pub fn claim(&mut self) -> Result<()> {
        // Verify NFT is staked
        require!(self.stake_account.is_staked, StakingError::NotStaked);
        
        // Calculate rewards as points
        let current_time = Clock::get()?.unix_timestamp;
        let time_elapsed = current_time - self.stake_account.last_claim_time;
        
        if time_elapsed <= 0 {
            return Err(StakingError::NoRewardsToClaim.into());
        }
        
        // Calculate points based on days staked
        let days_elapsed = (time_elapsed / 86400) as u64;
        let points_earned = days_elapsed.saturating_mul(self.stake_config.reward_rate);
        
        self.user_account.reward_claimed = self.user_account.reward_claimed
            .checked_add(points_earned)
            .ok_or(StakingError::ArithmeticOverflow)?;
        
        self.stake_account.last_claim_time = current_time;
        self.user_account.last_claim_time = current_time;
        
        msg!("Claimed {} points", points_earned);
        Ok(())
    }
}