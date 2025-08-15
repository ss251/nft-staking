use anchor_lang::prelude::*;
use anchor_spl::{
    token::Token,
    token_interface::Mint,
};

use crate::{constants::*, state::StakeConfig};

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    
    #[account(
        init,
        payer = authority,
        space = 8 + StakeConfig::INIT_SPACE,
        seeds = [STAKE_CONFIG_SEED],
        bump
    )]
    pub stake_config: Account<'info, StakeConfig>,
    
    pub reward_mint: InterfaceAccount<'info, Mint>,
    
    /// CHECK: Collection mint for verification
    pub collection: UncheckedAccount<'info>,
    
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
}

impl<'info> InitializeConfig<'info> {
    pub fn initialize_config(&mut self, bumps: &InitializeConfigBumps) -> Result<()> {
        self.stake_config.set_inner(StakeConfig {
            authority: self.authority.key(),
            reward_mint: self.reward_mint.key(),
            collection: self.collection.key(),
            reward_rate: DEFAULT_REWARD_RATE,
            is_paused: false,
            total_staked: 0,
            bump: bumps.stake_config,
        });
        
        Ok(())
    }
}