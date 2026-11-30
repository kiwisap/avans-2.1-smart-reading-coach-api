import { and, eq, isNotNull, sql } from 'drizzle-orm';
import { adviceSuggestions } from '../db/schema.js';
import type { Database } from '../db/types.js';
import type { DismissReason } from '../advice/dismissReasons.js';
import type { AdviceSource } from '../advice/sources.js';

export function createSuggestionRepository(db: Database) {
    return {
        // Remembers which titles Bo showed. A title shown before keeps its first source and time.
        async recordShown(userId: string, bookIds: string[], source: AdviceSource): Promise<void> {
            if (bookIds.length === 0) return;
            await db
                .insert(adviceSuggestions)
                .values(bookIds.map((bookId) => ({ userId, bookId, source })))
                .onConflictDoUpdate({
                    target: [adviceSuggestions.userId, adviceSuggestions.bookId],
                    set: { lastShownAt: sql`now()` },
                });
        },

        // "Niet voor mij". Only a title Bo really showed this student can be waved away.
        // Returns false when Bo never showed it.
        async dismiss(
            userId: string,
            bookId: string,
            reason: DismissReason | null,
        ): Promise<boolean> {
            const rows = await db
                .update(adviceSuggestions)
                .set({ dismissedAt: sql`now()`, dismissReason: reason })
                .where(
                    and(eq(adviceSuggestions.userId, userId), eq(adviceSuggestions.bookId, bookId)),
                )
                .returning({ bookId: adviceSuggestions.bookId });
            return rows.length > 0;
        },

        // Undo of "Niet voor mij", right after a mistap. Returns false when nothing was dismissed.
        async undoDismiss(userId: string, bookId: string): Promise<boolean> {
            const rows = await db
                .update(adviceSuggestions)
                .set({ dismissedAt: null, dismissReason: null })
                .where(
                    and(
                        eq(adviceSuggestions.userId, userId),
                        eq(adviceSuggestions.bookId, bookId),
                        isNotNull(adviceSuggestions.dismissedAt),
                    ),
                )
                .returning({ bookId: adviceSuggestions.bookId });
            return rows.length > 0;
        },

        // The titles this student waved away, so they never come back in the advice.
        async dismissedBookIds(userId: string): Promise<string[]> {
            const rows = await db
                .select({ bookId: adviceSuggestions.bookId })
                .from(adviceSuggestions)
                .where(
                    and(
                        eq(adviceSuggestions.userId, userId),
                        isNotNull(adviceSuggestions.dismissedAt),
                    ),
                );
            return rows.map((row) => row.bookId);
        },
    };
}

export type SuggestionRepository = ReturnType<typeof createSuggestionRepository>;
