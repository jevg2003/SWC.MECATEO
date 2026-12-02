import { createCompanyRoute, myCompaniesRoute } from "@/server/companies/endpoints";

export const GET = myCompaniesRoute();
export const POST = createCompanyRoute();
