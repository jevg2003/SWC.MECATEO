import { z } from "zod";

const tooLong = (max: number) => `Use ${max} caracteres como máximo.`;

/** A required short text. */
export const requiredText = (max: number, required = "Este dato es obligatorio.") => z.string().trim().min(1, required).max(max, tooLong(max));
/** A text that may be empty. */
export const freeText = (max: number) => z.string().trim().max(max, tooLong(max));
