export const CATEGORIES = [
  { id: 'rizz', label: 'Rizz', emoji: '🔥', description: 'How smooth are you really?' },
  { id: 'funny', label: 'Funny', emoji: '😂', description: 'Are you actually hilarious?' },
  { id: 'mce', label: 'Main Character', emoji: '👑', description: 'Are you the main character?' },
  { id: 'fashion', label: 'Fashion', emoji: '👗', description: 'How does your fit rate?' },
  { id: 'delulu', label: 'Delulu Level', emoji: '🤪', description: 'How delusional are you?' },
  { id: 'gym', label: 'Gym Progress', emoji: '💪', description: 'Are those gains real?' },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];

export interface Poll {
  id: string;
  creator: string;
  category: CategoryId;
  selfScore: number;
  creatorStake: bigint;
  totalRatings: number;
  isClosed: boolean;
  createdAt: number;
}

export interface PollResult {
  selfScore: number;
  avgScore: number;
  gap: number;
  isDelusional: boolean;
}

export const STAKE_OPTIONS = [
  { label: '1 STRK', value: '1' },
  { label: '5 STRK', value: '5' },
  { label: '10 STRK', value: '10' },
  { label: '20 STRK', value: '20' },
] as const;

export const RATER_STAKE_STRK = '1';
