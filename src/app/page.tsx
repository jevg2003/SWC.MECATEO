import { redirect } from "next/navigation";
import { BRAND_HREF } from "@/components/shell/nav";

/** The app has no landing page: `/` opens the market screen. */
export default function Page() {
  redirect(BRAND_HREF);
}
