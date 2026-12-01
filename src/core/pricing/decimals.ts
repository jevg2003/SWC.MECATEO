import { z } from "zod";

const message = "Ingrese un número con punto decimal";
export const decimalString = z.string({ error: message }).trim().regex(/^-?\d+(\.\d+)?$/, { error: message });
export const nonNegativeDecimal = z.string({ error: message }).trim().regex(/^\d+(\.\d+)?$/, { error: "Ingrese un número de 0 o más, con punto decimal" });
