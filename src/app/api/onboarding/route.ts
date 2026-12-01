import { onboardingRoute } from "@/server/companies/endpoints";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Next question (or the final proposal) of the company onboarding. Keys are read from the server environment only. */
export const POST = onboardingRoute();
