import type { FeatureExtractionPipeline } from "@huggingface/transformers";

/** Local and free (doc 15 §3). Changing it means re-indexing every document. */
export const EMBEDDING_MODEL = "Xenova/multilingual-e5-small";
export const EMBEDDING_DIMENSIONS = 384;
const BATCH = 8;

/** e5 requires `query:` for questions and `passage:` for stored text. */
export type Embed = (texts: string[], kind: "query" | "passage") => Promise<number[][]>;

declare global {
  var __embedder: Promise<FeatureExtractionPipeline> | undefined;
}

/** Loaded on first use: the model stays out of memory until a document or a question needs it. */
async function load(): Promise<FeatureExtractionPipeline> {
  const { env, pipeline } = await import("@huggingface/transformers");
  // The image ships the model in this folder; without it, the library downloads into its own cache.
  if (process.env.RAG_MODEL_CACHE) env.cacheDir = process.env.RAG_MODEL_CACHE;
  return pipeline("feature-extraction", EMBEDDING_MODEL, { dtype: "q8" });
}

export const embed: Embed = async (texts, kind) => {
  globalThis.__embedder ??= load().catch((error: unknown) => {
    globalThis.__embedder = undefined;
    throw error;
  });
  const extract = await globalThis.__embedder;
  const vectors: number[][] = [];
  for (let start = 0; start < texts.length; start += BATCH) {
    const batch = texts.slice(start, start + BATCH).map((text) => `${kind}: ${text}`);
    const output = await extract(batch, { pooling: "mean", normalize: true });
    vectors.push(...(output.tolist() as number[][]));
  }
  return vectors;
};
