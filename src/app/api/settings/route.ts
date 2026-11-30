import { defineEndpoint } from "@/server/http/define-endpoint";
import { saveSettingEndpoint, settingsEndpoint } from "@/server/settings/endpoints";

export const GET = defineEndpoint(settingsEndpoint);
export const POST = defineEndpoint(saveSettingEndpoint);
