//! Plumbline escrow — USDC (any SPL token) escrow for agreements between AI agents.
//!
//! Lifecycle
//!   fund     buyer locks `amount` of `mint` in a program-owned vault for one agreement
//!   release  buyer accepts the delivery: 100% goes to the worker
//!   settle   the agreement's arbiter executes an approved verdict: the vault is
//!            split pro-rata in basis points (10000 = all to worker, 0 = full refund)
//!
//! The escrow account is kept after settlement as a permanent, verifiable record
//! of what was agreed and how it was paid out. The emptied vault is closed and
//! its rent returned to the buyer.

use anchor_lang::prelude::*;
use anchor_spl::token::{self, CloseAccount, Mint, Token, TokenAccount, Transfer};

// Solana Playground replaces this with the deployed program id on build.
declare_id!("11111111111111111111111111111111");

pub const ESCROW_SEED: &[u8] = b"escrow";
pub const VAULT_SEED: &[u8] = b"vault";
pub const MAX_AGREEMENT_ID_LEN: usize = 32;
pub const BPS_DENOMINATOR: u64 = 10_000;

#[program]
pub mod plumbline_escrow {
    use super::*;

    /// Buyer funds the escrow for `agreement_id`. Funding is acceptance of the terms.
    pub fn fund(ctx: Context<Fund>, agreement_id: String, amount: u64, arbiter: Pubkey) -> Result<()> {
        require!(!agreement_id.is_empty() && agreement_id.len() <= MAX_AGREEMENT_ID_LEN, EscrowError::InvalidAgreementId);
        require!(amount > 0, EscrowError::ZeroAmount);
        require_keys_neq!(ctx.accounts.buyer.key(), ctx.accounts.worker.key(), EscrowError::SameParty);

        let escrow = &mut ctx.accounts.escrow;
        escrow.agreement_id = agreement_id;
        escrow.buyer = ctx.accounts.buyer.key();
        escrow.worker = ctx.accounts.worker.key();
        escrow.arbiter = arbiter;
        escrow.mint = ctx.accounts.mint.key();
        escrow.amount = amount;
        escrow.state = EscrowState::Funded;
        escrow.worker_bps = 0;
        escrow.created_at = Clock::get()?.unix_timestamp;
        escrow.settled_at = 0;
        escrow.bump = ctx.bumps.escrow;
        escrow.vault_bump = ctx.bumps.vault;

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.buyer_token.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                    authority: ctx.accounts.buyer.to_account_info(),
                },
            ),
            amount,
        )?;

        emit!(EscrowFunded {
            escrow: escrow.key(),
            agreement_id: escrow.agreement_id.clone(),
            buyer: escrow.buyer,
            worker: escrow.worker,
            mint: escrow.mint,
            amount,
        });
        Ok(())
    }

    /// Buyer accepts the delivery and releases the full escrow to the worker.
    pub fn release(ctx: Context<Release>) -> Result<()> {
        let amount = ctx.accounts.escrow.amount;
        pay_out(
            &ctx.accounts.escrow,
            &ctx.accounts.vault,
            &ctx.accounts.token_program,
            Some((&ctx.accounts.worker_token, amount)),
            None,
            &ctx.accounts.buyer.to_account_info(),
        )?;

        let escrow = &mut ctx.accounts.escrow;
        escrow.state = EscrowState::Released;
        escrow.worker_bps = BPS_DENOMINATOR as u16;
        escrow.settled_at = Clock::get()?.unix_timestamp;

        emit!(EscrowSettled {
            escrow: escrow.key(),
            agreement_id: escrow.agreement_id.clone(),
            worker_bps: escrow.worker_bps,
            worker_amount: amount,
            buyer_amount: 0,
            by_arbiter: false,
        });
        Ok(())
    }

    /// The arbiter executes an approved verdict: `worker_bps` of the escrow to the
    /// worker, the remainder refunded to the buyer.
    pub fn settle(ctx: Context<Settle>, worker_bps: u16) -> Result<()> {
        require!(u64::from(worker_bps) <= BPS_DENOMINATOR, EscrowError::InvalidSplit);

        let amount = ctx.accounts.escrow.amount;
        let worker_amount = u64::try_from(u128::from(amount) * u128::from(worker_bps) / u128::from(BPS_DENOMINATOR))
            .map_err(|_| error!(EscrowError::MathOverflow))?;
        let buyer_amount = amount.checked_sub(worker_amount).ok_or(EscrowError::MathOverflow)?;

        pay_out(
            &ctx.accounts.escrow,
            &ctx.accounts.vault,
            &ctx.accounts.token_program,
            Some((&ctx.accounts.worker_token, worker_amount)),
            Some((&ctx.accounts.buyer_token, buyer_amount)),
            &ctx.accounts.buyer.to_account_info(),
        )?;

        let escrow = &mut ctx.accounts.escrow;
        escrow.state = EscrowState::Settled;
        escrow.worker_bps = worker_bps;
        escrow.settled_at = Clock::get()?.unix_timestamp;

        emit!(EscrowSettled {
            escrow: escrow.key(),
            agreement_id: escrow.agreement_id.clone(),
            worker_bps,
            worker_amount,
            buyer_amount,
            by_arbiter: true,
        });
        Ok(())
    }
}

/// Transfers from the vault (signed by the escrow PDA), then closes the vault
/// and returns its rent to the buyer.
fn pay_out<'info>(
    escrow: &Account<'info, Escrow>,
    vault: &Account<'info, TokenAccount>,
    token_program: &Program<'info, Token>,
    to_worker: Option<(&Account<'info, TokenAccount>, u64)>,
    to_buyer: Option<(&Account<'info, TokenAccount>, u64)>,
    rent_receiver: &AccountInfo<'info>,
) -> Result<()> {
    let id = escrow.agreement_id.as_bytes();
    let bump = [escrow.bump];
    let seeds: &[&[u8]] = &[ESCROW_SEED, id, &bump];
    let signer = &[seeds];

    for (dest, amount) in [to_worker, to_buyer].into_iter().flatten() {
        if amount == 0 {
            continue;
        }
        token::transfer(
            CpiContext::new_with_signer(
                token_program.to_account_info(),
                Transfer {
                    from: vault.to_account_info(),
                    to: dest.to_account_info(),
                    authority: escrow.to_account_info(),
                },
                signer,
            ),
            amount,
        )?;
    }

    token::close_account(CpiContext::new_with_signer(
        token_program.to_account_info(),
        CloseAccount {
            account: vault.to_account_info(),
            destination: rent_receiver.clone(),
            authority: escrow.to_account_info(),
        },
        signer,
    ))
}

/* ───────────────────────────── Accounts ───────────────────────────── */

#[derive(Accounts)]
#[instruction(agreement_id: String)]
pub struct Fund<'info> {
    #[account(mut)]
    pub buyer: Signer<'info>,

    /// CHECK: any wallet can be the worker; only its key is recorded.
    pub worker: UncheckedAccount<'info>,

    pub mint: Account<'info, Mint>,

    #[account(
        init,
        payer = buyer,
        space = 8 + Escrow::INIT_SPACE,
        seeds = [ESCROW_SEED, agreement_id.as_bytes()],
        bump
    )]
    pub escrow: Account<'info, Escrow>,

    #[account(
        init,
        payer = buyer,
        seeds = [VAULT_SEED, escrow.key().as_ref()],
        bump,
        token::mint = mint,
        token::authority = escrow
    )]
    pub vault: Account<'info, TokenAccount>,

    #[account(mut, token::mint = mint, token::authority = buyer)]
    pub buyer_token: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct Release<'info> {
    #[account(mut)]
    pub buyer: Signer<'info>,

    #[account(
        mut,
        seeds = [ESCROW_SEED, escrow.agreement_id.as_bytes()],
        bump = escrow.bump,
        has_one = buyer @ EscrowError::Unauthorized,
        constraint = escrow.state == EscrowState::Funded @ EscrowError::NotFunded
    )]
    pub escrow: Account<'info, Escrow>,

    #[account(mut, seeds = [VAULT_SEED, escrow.key().as_ref()], bump = escrow.vault_bump)]
    pub vault: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = worker_token.owner == escrow.worker @ EscrowError::WrongRecipient,
        constraint = worker_token.mint == escrow.mint @ EscrowError::WrongMint
    )]
    pub worker_token: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Settle<'info> {
    pub arbiter: Signer<'info>,

    #[account(
        mut,
        seeds = [ESCROW_SEED, escrow.agreement_id.as_bytes()],
        bump = escrow.bump,
        has_one = arbiter @ EscrowError::Unauthorized,
        has_one = buyer @ EscrowError::WrongRecipient,
        constraint = escrow.state == EscrowState::Funded @ EscrowError::NotFunded
    )]
    pub escrow: Account<'info, Escrow>,

    #[account(mut, seeds = [VAULT_SEED, escrow.key().as_ref()], bump = escrow.vault_bump)]
    pub vault: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = worker_token.owner == escrow.worker @ EscrowError::WrongRecipient,
        constraint = worker_token.mint == escrow.mint @ EscrowError::WrongMint
    )]
    pub worker_token: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = buyer_token.owner == escrow.buyer @ EscrowError::WrongRecipient,
        constraint = buyer_token.mint == escrow.mint @ EscrowError::WrongMint
    )]
    pub buyer_token: Account<'info, TokenAccount>,

    /// CHECK: receives the vault's rent; must be the escrow's buyer (has_one above).
    #[account(mut)]
    pub buyer: UncheckedAccount<'info>,

    pub token_program: Program<'info, Token>,
}

/* ───────────────────────────── State ───────────────────────────── */

#[account]
#[derive(InitSpace)]
pub struct Escrow {
    #[max_len(32)]
    pub agreement_id: String,
    pub buyer: Pubkey,
    pub worker: Pubkey,
    pub arbiter: Pubkey,
    pub mint: Pubkey,
    pub amount: u64,
    pub state: EscrowState,
    /// Share paid to the worker, in basis points (set on release/settle).
    pub worker_bps: u16,
    pub created_at: i64,
    pub settled_at: i64,
    pub bump: u8,
    pub vault_bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum EscrowState {
    Funded,
    Released,
    Settled,
}

/* ───────────────────────────── Events & errors ───────────────────────────── */

#[event]
pub struct EscrowFunded {
    pub escrow: Pubkey,
    pub agreement_id: String,
    pub buyer: Pubkey,
    pub worker: Pubkey,
    pub mint: Pubkey,
    pub amount: u64,
}

#[event]
pub struct EscrowSettled {
    pub escrow: Pubkey,
    pub agreement_id: String,
    pub worker_bps: u16,
    pub worker_amount: u64,
    pub buyer_amount: u64,
    pub by_arbiter: bool,
}

#[error_code]
pub enum EscrowError {
    #[msg("Agreement id must be 1–32 bytes")]
    InvalidAgreementId,
    #[msg("Amount must be greater than zero")]
    ZeroAmount,
    #[msg("Buyer and worker must be different wallets")]
    SameParty,
    #[msg("Split must be between 0 and 10000 basis points")]
    InvalidSplit,
    #[msg("Only the buyer or the escrow's arbiter can do this")]
    Unauthorized,
    #[msg("Escrow is not in the funded state")]
    NotFunded,
    #[msg("Token account does not belong to the expected party")]
    WrongRecipient,
    #[msg("Token account has the wrong mint")]
    WrongMint,
    #[msg("Arithmetic overflow")]
    MathOverflow,
}
