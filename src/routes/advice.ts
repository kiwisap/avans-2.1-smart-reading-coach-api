import type { FastifyInstance } from 'fastify';
import { DISMISS_REASONS } from '../advice/dismissReasons.js';
import type { DismissTipDto } from '../dto/dismissTipDto.js';
import { ok, problems, secured } from '../openapi/helpers.js';
import { createBookRepository } from '../repositories/bookRepository.js';
import { createProfileRepository } from '../repositories/profileRepository.js';
import { createReadingListRepository } from '../repositories/readingListRepository.js';
import { createRatingRepository } from '../repositories/ratingRepository.js';
import { createSuggestionRepository } from '../repositories/suggestionRepository.js';
import { createAdviceService } from '../services/adviceService.js';
import { createSynonymRepository } from '../repositories/synonymRepository.js';

export default async function adviceRoutes(fastify: FastifyInstance): Promise<void> {
    const adviceService = createAdviceService({
        profileRepository: createProfileRepository(fastify.db),
        bookRepository: createBookRepository(fastify.mongo.db),
        readingListRepository: createReadingListRepository(fastify.db),
        suggestionRepository: createSuggestionRepository(fastify.db),
        ratingRepository: createRatingRepository(fastify.db),
        synonymRepository: createSynonymRepository(fastify.mongo.db),
        aiClient: fastify.ai,
    });

    const schema = {
        tags: ['Advice'],
        summary: 'Get book recommendations for the logged in student',
        description:
            'Based on the saved reading profile and the reading list. The AI model gives the advice ' +
            'when the AI service is available, otherwise the rule based scoring does. Each suggestion ' +
            'explains why it was recommended. Titles on the reading list are never suggested, so the ' +
            'advice changes when the student adds or reads titles.',
        security: secured,
        response: {
            200: ok(
                'Advice',
                'Recommended books, best match first, and where the advice comes from.',
            ),
            ...problems(401, 403, 409),
        },
    };

    // Advice is based on the saved reading profile of the logged in student.
    fastify.get('/advice', { preHandler: fastify.authorize('student'), schema }, async (request) =>
        adviceService.getAdvice(request.user.sub, request.locale),
    );

    const bookParams = {
        type: 'object',
        required: ['bookId'],
        properties: {
            bookId: { type: 'string', minLength: 1, description: 'Catalog id of the tip.' },
        },
    };

    const dismissSchema = {
        tags: ['Advice'],
        summary: 'Wave a tip of Bo away ("Niet voor mij")',
        description:
            'The title is not suggested again, and the AI model counts it as rejected. The reason ' +
            'is optional; teachers see how often each reason comes up.',
        security: secured,
        params: bookParams,
        body: {
            type: 'object',
            additionalProperties: false,
            properties: {
                // null must be in the enum too: nullable alone does not let null pass an enum.
                reason: { type: 'string', enum: [...DISMISS_REASONS, null], nullable: true },
            },
        },
        response: {
            204: { description: 'Dismissed.', type: 'null' },
            ...problems(400, 401, 403, 404),
        },
    };

    const undoSchema = {
        tags: ['Advice'],
        summary: 'Undo "Niet voor mij" for a tip',
        security: secured,
        params: bookParams,
        response: {
            204: { description: 'Restored.', type: 'null' },
            ...problems(400, 401, 403, 404),
        },
    };

    fastify.post<{ Params: { bookId: string }; Body: DismissTipDto }>(
        '/advice/:bookId/dismissal',
        { preHandler: fastify.authorize('student'), schema: dismissSchema },
        async (request, reply) => {
            await adviceService.dismiss(
                request.user.sub,
                request.params.bookId,
                request.body?.reason ?? null,
            );
            return reply.code(204).send();
        },
    );

    fastify.delete<{ Params: { bookId: string } }>(
        '/advice/:bookId/dismissal',
        { preHandler: fastify.authorize('student'), schema: undoSchema },
        async (request, reply) => {
            await adviceService.undoDismiss(request.user.sub, request.params.bookId);
            return reply.code(204).send();
        },
    );
}
