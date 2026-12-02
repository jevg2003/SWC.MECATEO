// Image build step: downloads the embeddings model into the folder given, so the running app never fetches it.
// Same model and precision as src/server/rag/embed.ts; the embedding also proves the native runtime loads here.
import { env, pipeline } from "@huggingface/transformers";

env.cacheDir = process.argv[2];
const extract = await pipeline("feature-extraction", "Xenova/multilingual-e5-small", { dtype: "q8" });
const output = await extract(["query: café"], { pooling: "mean", normalize: true });
console.log(`[fetch-model] ready, dimensions ${output.dims.join("x")}`);
