import { defineEndpoint } from "@/server/http/define-endpoint";
import { marketSnapshotEndpoint } from "@/server/market/endpoints";

export const GET = defineEndpoint(marketSnapshotEndpoint);
