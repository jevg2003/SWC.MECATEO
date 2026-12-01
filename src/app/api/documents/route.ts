import { defineEndpoint } from "@/server/http/define-endpoint";
import { documentEndpoints, uploadRoute } from "@/server/rag/endpoints";

export const runtime = "nodejs";

const documents = documentEndpoints();

export const GET = defineEndpoint(documents.list);
export const POST = uploadRoute();
export const PATCH = defineEndpoint(documents.audience);
export const DELETE = defineEndpoint(documents.remove);
