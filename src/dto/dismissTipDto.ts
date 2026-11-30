import type { DismissReason } from '../advice/dismissReasons.js';

// Body of POST /advice/:bookId/dismissal.
export interface DismissTipDto {
    reason?: DismissReason | null;
}
