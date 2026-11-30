import { historyOutput, type History, type HistoryInput } from "@/contracts/history";
import { fetchJson } from "@/features/mercado/api";

export const fetchHistory = (input: HistoryInput): Promise<History> => fetchJson(`/api/history?${new URLSearchParams(input)}`, historyOutput);
