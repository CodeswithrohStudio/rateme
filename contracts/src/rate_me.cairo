use starknet::ContractAddress;

#[starknet::interface]
pub trait IERC20<TContractState> {
    fn transfer_from(
        ref self: TContractState,
        sender: ContractAddress,
        recipient: ContractAddress,
        amount: u256,
    ) -> bool;
    fn transfer(ref self: TContractState, recipient: ContractAddress, amount: u256) -> bool;
}

#[starknet::interface]
pub trait IRateMe<TContractState> {
    fn create_poll(
        ref self: TContractState, category: felt252, self_score: u8, stake: u256,
    ) -> u256;
    fn submit_rating(ref self: TContractState, poll_id: u256, score: u8);
    fn close_poll(ref self: TContractState, poll_id: u256);
    fn get_poll(
        self: @TContractState, poll_id: u256,
    ) -> (ContractAddress, felt252, u8, u256, u32, bool, u64);
    fn get_result(self: @TContractState, poll_id: u256) -> (u8, u8, u8, bool);
    fn get_poll_count(self: @TContractState) -> u256;
    fn has_rated(self: @TContractState, poll_id: u256, rater: ContractAddress) -> bool;
    fn get_rater_score(
        self: @TContractState, poll_id: u256, rater: ContractAddress,
    ) -> (bool, u8);
}

#[starknet::contract]
pub mod RateMe {
    use super::{IERC20Dispatcher, IERC20DispatcherTrait};
    use starknet::{
        ContractAddress, get_caller_address, get_block_timestamp, get_contract_address,
    };
    use starknet::storage::{
        StoragePointerReadAccess, StoragePointerWriteAccess, StorageMapReadAccess,
        StorageMapWriteAccess, Map,
    };

    // Sepolia STRK token address
    const STRK_ADDRESS: felt252 =
        0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d;
    // 1 STRK = 10^18 units
    const RATER_STAKE: u256 = 1_000_000_000_000_000_000;
    // Gap >= 3 = delusional
    const DELUSIONAL_GAP: u8 = 3;
    // Accurate rater = within 1 point of average
    const ACCURACY_THRESHOLD: u8 = 1;

    #[storage]
    struct Storage {
        strk_token: ContractAddress,
        poll_count: u256,
        // Poll metadata
        poll_creator: Map<u256, ContractAddress>,
        poll_category: Map<u256, felt252>,
        poll_self_score: Map<u256, u8>,
        poll_creator_stake: Map<u256, u256>,
        poll_total_ratings: Map<u256, u32>,
        poll_rating_sum: Map<u256, u256>,
        poll_is_closed: Map<u256, bool>,
        poll_created_at: Map<u256, u64>,
        // Rater data: (poll_id, index) -> rater address
        poll_rater_count: Map<u256, u32>,
        poll_rater_at: Map<(u256, u32), ContractAddress>,
        poll_rater_score: Map<(u256, ContractAddress), u8>,
        poll_has_rated: Map<(u256, ContractAddress), bool>,
    }

    #[event]
    #[derive(Drop, starknet::Event)]
    pub enum Event {
        PollCreated: PollCreated,
        RatingSubmitted: RatingSubmitted,
        PollClosed: PollClosed,
    }

    #[derive(Drop, starknet::Event)]
    pub struct PollCreated {
        #[key]
        pub poll_id: u256,
        pub creator: ContractAddress,
        pub category: felt252,
        pub self_score: u8,
        pub stake: u256,
    }

    #[derive(Drop, starknet::Event)]
    pub struct RatingSubmitted {
        #[key]
        pub poll_id: u256,
        pub rater: ContractAddress,
        pub score: u8,
    }

    #[derive(Drop, starknet::Event)]
    pub struct PollClosed {
        #[key]
        pub poll_id: u256,
        pub self_score: u8,
        pub avg_score: u8,
        pub gap: u8,
        pub is_delusional: bool,
    }

    #[constructor]
    fn constructor(ref self: ContractState) {
        self.strk_token.write(STRK_ADDRESS.try_into().unwrap());
        self.poll_count.write(0);
    }

    #[abi(embed_v0)]
    impl RateMeImpl of super::IRateMe<ContractState> {
        /// Creator stakes STRK and publishes a self-score for a category.
        /// Returns the new poll_id.
        fn create_poll(
            ref self: ContractState, category: felt252, self_score: u8, stake: u256,
        ) -> u256 {
            assert(self_score <= 10, 'Score must be 0-10');
            assert(stake > 0, 'Stake must be > 0');

            let caller = get_caller_address();
            let strk = IERC20Dispatcher { contract_address: self.strk_token.read() };
            // Pull creator's stake into this contract
            strk.transfer_from(caller, get_contract_address(), stake);

            let poll_id = self.poll_count.read() + 1;
            self.poll_count.write(poll_id);
            self.poll_creator.write(poll_id, caller);
            self.poll_category.write(poll_id, category);
            self.poll_self_score.write(poll_id, self_score);
            self.poll_creator_stake.write(poll_id, stake);
            self.poll_total_ratings.write(poll_id, 0);
            self.poll_rating_sum.write(poll_id, 0);
            self.poll_is_closed.write(poll_id, false);
            self.poll_created_at.write(poll_id, get_block_timestamp());
            self.poll_rater_count.write(poll_id, 0);

            self.emit(PollCreated { poll_id, creator: caller, category, self_score, stake });
            poll_id
        }

        /// Anonymous friend stakes 1 STRK and submits their rating.
        fn submit_rating(ref self: ContractState, poll_id: u256, score: u8) {
            assert(!self.poll_is_closed.read(poll_id), 'Poll is closed');
            assert(score <= 10, 'Score must be 0-10');
            let caller = get_caller_address();
            assert(!self.poll_has_rated.read((poll_id, caller)), 'Already rated');
            assert(caller != self.poll_creator.read(poll_id), 'Creator cannot rate own poll');

            // Pull 1 STRK rater stake
            let strk = IERC20Dispatcher { contract_address: self.strk_token.read() };
            strk.transfer_from(caller, get_contract_address(), RATER_STAKE);

            let idx = self.poll_rater_count.read(poll_id);
            self.poll_rater_at.write((poll_id, idx), caller);
            self.poll_rater_score.write((poll_id, caller), score);
            self.poll_has_rated.write((poll_id, caller), true);
            self.poll_rater_count.write(poll_id, idx + 1);

            let new_total = self.poll_total_ratings.read(poll_id) + 1;
            let new_sum = self.poll_rating_sum.read(poll_id) + score.into();
            self.poll_total_ratings.write(poll_id, new_total);
            self.poll_rating_sum.write(poll_id, new_sum);

            self.emit(RatingSubmitted { poll_id, rater: caller, score });
        }

        /// Creator closes the poll and triggers fund distribution.
        ///
        /// Distribution logic:
        /// - gap = |self_score - avg_friend_score|
        /// - If gap >= 3 (delusional): creator loses stake → split among accurate raters (within 1
        /// of avg). Outlier rater stakes kept as protocol fee.
        /// - If gap < 3 (based): creator gets stake back. Accurate raters get their stake back.
        /// Outlier raters lose stake (protocol fee).
        fn close_poll(ref self: ContractState, poll_id: u256) {
            let creator = self.poll_creator.read(poll_id);
            assert(get_caller_address() == creator, 'Only creator can close');
            assert(!self.poll_is_closed.read(poll_id), 'Poll already closed');

            self.poll_is_closed.write(poll_id, true);
            let total = self.poll_total_ratings.read(poll_id);

            if total == 0 {
                // No raters: refund creator
                let strk = IERC20Dispatcher { contract_address: self.strk_token.read() };
                strk.transfer(creator, self.poll_creator_stake.read(poll_id));
                return;
            }

            let sum = self.poll_rating_sum.read(poll_id);
            let avg_u256: u256 = sum / total.into();
            let avg_score: u8 = avg_u256.try_into().unwrap();
            let self_score = self.poll_self_score.read(poll_id);
            let gap: u8 = if self_score > avg_score {
                self_score - avg_score
            } else {
                avg_score - self_score
            };
            let is_delusional = gap >= DELUSIONAL_GAP;
            let creator_stake = self.poll_creator_stake.read(poll_id);
            let strk = IERC20Dispatcher { contract_address: self.strk_token.read() };

            if is_delusional {
                // Count accurate raters first
                let mut accurate_count: u32 = 0;
                let mut i: u32 = 0;
                while i < total {
                    let rater = self.poll_rater_at.read((poll_id, i));
                    let rater_score = self.poll_rater_score.read((poll_id, rater));
                    let rater_gap: u8 = if rater_score > avg_score {
                        rater_score - avg_score
                    } else {
                        avg_score - rater_score
                    };
                    if rater_gap <= ACCURACY_THRESHOLD {
                        accurate_count += 1;
                    }
                    i += 1;
                };

                if accurate_count > 0 {
                    // Split creator's stake equally among accurate raters
                    let reward_per_rater = creator_stake / accurate_count.into();
                    let mut j: u32 = 0;
                    while j < total {
                        let rater = self.poll_rater_at.read((poll_id, j));
                        let rater_score = self.poll_rater_score.read((poll_id, rater));
                        let rater_gap: u8 = if rater_score > avg_score {
                            rater_score - avg_score
                        } else {
                            avg_score - rater_score
                        };
                        if rater_gap <= ACCURACY_THRESHOLD {
                            // Accurate rater: gets 1 STRK back + share of creator's stake
                            strk.transfer(rater, RATER_STAKE + reward_per_rater);
                        }
                        // Outlier rater: stake stays as protocol fee
                        j += 1;
                    };
                } else {
                    // No accurate raters: return all rater stakes, creator loses stake
                    let mut j: u32 = 0;
                    while j < total {
                        let rater = self.poll_rater_at.read((poll_id, j));
                        strk.transfer(rater, RATER_STAKE);
                        j += 1;
                    };
                }
            } else {
                // Creator was accurate: gets stake back
                strk.transfer(creator, creator_stake);
                // Accurate raters get stake back; outliers lose theirs
                let mut i: u32 = 0;
                while i < total {
                    let rater = self.poll_rater_at.read((poll_id, i));
                    let rater_score = self.poll_rater_score.read((poll_id, rater));
                    let rater_gap: u8 = if rater_score > avg_score {
                        rater_score - avg_score
                    } else {
                        avg_score - rater_score
                    };
                    if rater_gap <= ACCURACY_THRESHOLD {
                        strk.transfer(rater, RATER_STAKE);
                    }
                    // Outlier rater stake kept as protocol fee
                    i += 1;
                };
            }

            self.emit(PollClosed { poll_id, self_score, avg_score, gap, is_delusional });
        }

        fn get_poll(
            self: @ContractState, poll_id: u256,
        ) -> (ContractAddress, felt252, u8, u256, u32, bool, u64) {
            (
                self.poll_creator.read(poll_id),
                self.poll_category.read(poll_id),
                self.poll_self_score.read(poll_id),
                self.poll_creator_stake.read(poll_id),
                self.poll_total_ratings.read(poll_id),
                self.poll_is_closed.read(poll_id),
                self.poll_created_at.read(poll_id),
            )
        }

        fn get_result(self: @ContractState, poll_id: u256) -> (u8, u8, u8, bool) {
            assert(self.poll_is_closed.read(poll_id), 'Poll not closed yet');
            let self_score = self.poll_self_score.read(poll_id);
            let total = self.poll_total_ratings.read(poll_id);
            let sum = self.poll_rating_sum.read(poll_id);
            let avg_u256: u256 = if total > 0 {
                sum / total.into()
            } else {
                0
            };
            let avg_score: u8 = avg_u256.try_into().unwrap();
            let gap: u8 = if self_score > avg_score {
                self_score - avg_score
            } else {
                avg_score - self_score
            };
            let is_delusional = gap >= DELUSIONAL_GAP;
            (self_score, avg_score, gap, is_delusional)
        }

        fn get_poll_count(self: @ContractState) -> u256 {
            self.poll_count.read()
        }

        fn has_rated(self: @ContractState, poll_id: u256, rater: ContractAddress) -> bool {
            self.poll_has_rated.read((poll_id, rater))
        }

        fn get_rater_score(
            self: @ContractState, poll_id: u256, rater: ContractAddress,
        ) -> (bool, u8) {
            let has_rated = self.poll_has_rated.read((poll_id, rater));
            let score = self.poll_rater_score.read((poll_id, rater));
            (has_rated, score)
        }
    }
}
