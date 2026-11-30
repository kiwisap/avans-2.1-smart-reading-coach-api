// Why a student waved a tip of Bo away with "Niet voor mij". The reason is optional: one tap on
// the button is enough. Teachers see how often each reason comes up.
export const DISMISS_REASONS = [
    'too_hard',
    'too_long',
    'not_interested',
    'already_read',
    'other',
] as const;
export type DismissReason = (typeof DISMISS_REASONS)[number];
