/** Sends the company the screen shows, so the server refuses a write after another window switched the shared cookie. */
export const COMPANY_HEADER = "x-company-id";

let shown: string | undefined;

export function setShownCompany(companyId: string): void {
  shown = companyId;
}

export const companyHeaders = (): Record<string, string> => (shown ? { [COMPANY_HEADER]: shown } : {});
