import type { FinanceError } from "./action-errors";
import type { FinanceUploadProblem } from "./file-storage";

/** A signed link the browser uploads one finance file to (see file-storage.ts). */
export type FinanceUpload = { path: string; token: string };

/** What the page shows for a refused finance file. */
export function fileError(problem: FinanceUploadProblem): FinanceError {
    switch (problem) {
        case "tooLarge":
            return "fileTooLarge";
        case "wrongType":
            return "fileWrongType";
        case "empty":
            return "fileEmpty";
        case "denied":
            return "forbidden";
        case "missing":
            return "failed";
    }
}
