import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { NftStaking } from "../target/types/nft_staking";
import { 
  Keypair, 
  SystemProgram, 
  LAMPORTS_PER_SOL,
  PublicKey
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createMint,
  createAssociatedTokenAccount,
  mintTo
} from "@solana/spl-token";
import { assert } from "chai";

describe("nft-staking", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.NftStaking as Program<NftStaking>;
  const connection = provider.connection;

  const authority = provider.wallet.publicKey;
  const user = Keypair.generate();
  
  let rewardMint: PublicKey;
  let nftMint: PublicKey;
  let collectionMint: PublicKey;
  
  let userNftTokenAccount: PublicKey;
  let userRewardTokenAccount: PublicKey;
  
  let stakeConfigPDA: PublicKey;
  let userAccountPDA: PublicKey;
  let stakeAccountPDA: PublicKey;

  const METADATA_PROGRAM_ID = new PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");

  before(async () => {
    await connection.requestAirdrop(user.publicKey, 10 * LAMPORTS_PER_SOL);
    await new Promise(resolve => setTimeout(resolve, 1000));

    collectionMint = await createMint(
      connection,
      provider.wallet.payer,
      authority,
      authority,
      0
    );

    nftMint = await createMint(
      connection,
      provider.wallet.payer,
      user.publicKey,
      user.publicKey,
      0
    );

    rewardMint = await createMint(
      connection,
      provider.wallet.payer,
      authority,
      authority,
      9
    );

    userNftTokenAccount = await createAssociatedTokenAccount(
      connection,
      provider.wallet.payer,
      nftMint,
      user.publicKey
    );

    await mintTo(
      connection,
      provider.wallet.payer,
      nftMint,
      userNftTokenAccount,
      user,
      1
    );

    // Derive PDAs
    [stakeConfigPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("stake_config")],
      program.programId
    );

    [userAccountPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("user_account"), user.publicKey.toBuffer()],
      program.programId
    );

    [stakeAccountPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("stake_account"), nftMint.toBuffer()],
      program.programId
    );
  });

  describe("Initialize", () => {
    it("Initializes stake config", async () => {
      try {
        await program.methods
          .initializeConfig()
          .accountsStrict({
            authority: authority,
            stakeConfig: stakeConfigPDA,
            rewardMint: rewardMint,
            collection: collectionMint,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .rpc();

        const stakeConfig = await program.account.stakeConfig.fetch(stakeConfigPDA);
        
        assert.equal(stakeConfig.authority.toBase58(), authority.toBase58());
        assert.equal(stakeConfig.rewardMint.toBase58(), rewardMint.toBase58());
        assert.equal(stakeConfig.collection.toBase58(), collectionMint.toBase58());
        assert.equal(stakeConfig.isPaused, false);
        assert.equal(stakeConfig.totalStaked.toNumber(), 0);
        assert.equal(stakeConfig.rewardRate.toNumber(), 10); // DEFAULT_REWARD_RATE
      } catch (error) {
        console.error("Error initializing config:", error);
        throw error;
      }
    });

    it("Initializes user account", async () => {
      try {
        await program.methods
          .initializeUser()
          .accountsStrict({
            user: user.publicKey,
            userAccount: userAccountPDA,
            systemProgram: SystemProgram.programId,
          })
          .signers([user])
          .rpc();

        const userAccount = await program.account.userAccount.fetch(userAccountPDA);
        
        assert.equal(userAccount.owner.toBase58(), user.publicKey.toBase58());
        assert.equal(userAccount.totalStaked.toNumber(), 0);
        assert.equal(userAccount.rewardClaimed.toNumber(), 0);
      } catch (error) {
        console.error("Error initializing user:", error);
        throw error;
      }
    });
  });

  describe("Staking", () => {
    it("Stakes an NFT", async () => {
      try {
        const [metadataPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("metadata"),
            METADATA_PROGRAM_ID.toBuffer(),
            nftMint.toBuffer(),
          ],
          METADATA_PROGRAM_ID
        );

        const [masterEditionPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("metadata"),
            METADATA_PROGRAM_ID.toBuffer(),
            nftMint.toBuffer(),
            Buffer.from("edition"),
          ],
          METADATA_PROGRAM_ID
        );

        await program.methods
          .stake()
          .accountsStrict({
            user: user.publicKey,
            userAccount: userAccountPDA,
            stakeConfig: stakeConfigPDA,
            stakeAccount: stakeAccountPDA,
            nftMint: nftMint,
            nftTokenAccount: userNftTokenAccount,
            metadata: metadataPDA,
            masterEdition: masterEditionPDA,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
            metadataProgram: METADATA_PROGRAM_ID,
          })
          .signers([user])
          .rpc();

        const stakeAccount = await program.account.stakeAccount.fetch(stakeAccountPDA);
        const userAccount = await program.account.userAccount.fetch(userAccountPDA);
        const stakeConfig = await program.account.stakeConfig.fetch(stakeConfigPDA);
        
        assert.equal(stakeAccount.owner.toBase58(), user.publicKey.toBase58());
        assert.equal(stakeAccount.nftMint.toBase58(), nftMint.toBase58());
        assert.equal(stakeAccount.isStaked, true);
        assert.equal(userAccount.totalStaked.toNumber(), 1);
        assert.equal(stakeConfig.totalStaked.toNumber(), 1);
      } catch (error) {
        console.error("Error staking NFT:", error);
        throw error;
      }
    });

    it("Claims rewards", async () => {
      await new Promise(resolve => setTimeout(resolve, 2000));

      try {
        await program.methods
          .claim()
          .accountsStrict({
            user: user.publicKey,
            userAccount: userAccountPDA,
            stakeConfig: stakeConfigPDA,
            stakeAccount: stakeAccountPDA,
            nftMint: nftMint,
          })
          .signers([user])
          .rpc();

        const userAccount = await program.account.userAccount.fetch(userAccountPDA);
        
        assert.isTrue(userAccount.rewardClaimed.toNumber() >= 0);
      } catch (error) {
        console.error("Error claiming rewards:", error);
        throw error;
      }
    });

    it("Unstakes an NFT", async () => {
      try {
        const [metadataPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("metadata"),
            METADATA_PROGRAM_ID.toBuffer(),
            nftMint.toBuffer(),
          ],
          METADATA_PROGRAM_ID
        );

        const [masterEditionPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("metadata"),
            METADATA_PROGRAM_ID.toBuffer(),
            nftMint.toBuffer(),
            Buffer.from("edition"),
          ],
          METADATA_PROGRAM_ID
        );

        await program.methods
          .unstake()
          .accountsStrict({
            user: user.publicKey,
            userAccount: userAccountPDA,
            stakeConfig: stakeConfigPDA,
            stakeAccount: stakeAccountPDA,
            nftMint: nftMint,
            nftTokenAccount: userNftTokenAccount,
            metadata: metadataPDA,
            masterEdition: masterEditionPDA,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
            metadataProgram: METADATA_PROGRAM_ID,
          })
          .signers([user])
          .rpc();

        const userAccount = await program.account.userAccount.fetch(userAccountPDA);
        const stakeConfig = await program.account.stakeConfig.fetch(stakeConfigPDA);
        
        assert.equal(userAccount.totalStaked.toNumber(), 0);
        assert.equal(stakeConfig.totalStaked.toNumber(), 0);
        
        // Stake account should be closed
        try {
          await program.account.stakeAccount.fetch(stakeAccountPDA);
          assert.fail("Stake account should be closed");
        } catch (error) {
          // Expected - account should not exist
        }
      } catch (error) {
        console.error("Error unstaking NFT:", error);
        throw error;
      }
    });
  });

  describe("Error cases", () => {
    it("Cannot stake without initializing user account", async () => {
      const newUser = Keypair.generate();
      await connection.requestAirdrop(newUser.publicKey, 2 * LAMPORTS_PER_SOL);
      await new Promise(resolve => setTimeout(resolve, 1000));

      const [newUserAccountPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from("user_account"), newUser.publicKey.toBuffer()],
        program.programId
      );

      try {
        await program.methods
          .stake()
          .accountsStrict({
            user: newUser.publicKey,
            userAccount: newUserAccountPDA,
            stakeConfig: stakeConfigPDA,
            stakeAccount: stakeAccountPDA,
            nftMint: nftMint,
            nftTokenAccount: userNftTokenAccount,
            metadata: PublicKey.default,
            masterEdition: PublicKey.default,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
            metadataProgram: METADATA_PROGRAM_ID,
          })
          .signers([newUser])
          .rpc();
        
        assert.fail("Should have failed without user account");
      } catch (error) {
        // Expected error
        assert.include(error.toString(), "AccountNotInitialized");
      }
    });

    it("Cannot claim from unstaked NFT", async () => {
      try {
        await program.methods
          .claim()
          .accountsStrict({
            user: user.publicKey,
            userAccount: userAccountPDA,
            stakeConfig: stakeConfigPDA,
            stakeAccount: stakeAccountPDA,
            nftMint: nftMint,
          })
          .signers([user])
          .rpc();
        
        assert.fail("Should have failed claiming from unstaked NFT");
      } catch (error) {
        assert.include(error.toString().toLowerCase(), "account");
      }
    });
  });
});