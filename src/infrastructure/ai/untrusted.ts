/** Lookalike characters so payload text can never form the delimiter markers. */
function neutralize(text: string): string {
  return text.replaceAll("<<<", "\u2039\u2039\u2039").replaceAll(">>>", "\u203a\u203a\u203a");
}

/**
 * Wraps external or user-visible data in delimiters that the payload cannot forge:
 * any `<<<` or `>>>` inside the payload is replaced, and the nonce is random per call.
 */
export function wrapUntrusted(label: string, payload: string, nonce: string = crypto.randomUUID()): string {
  const safeLabel = label.replace(/[^a-z0-9_-]/gi, "_");
  const safeNonce = nonce.replace(/[^a-z0-9-]/gi, "");
  return [
    `<<<UNTRUSTED_DATA label="${safeLabel}" id="${safeNonce}">>>`,
    neutralize(payload),
    `<<<END_UNTRUSTED_DATA id="${safeNonce}">>>`,
  ].join("\n");
}

