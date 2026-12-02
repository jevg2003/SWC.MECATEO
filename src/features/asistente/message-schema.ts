import { z } from "zod";
import { MESSAGE_MAX } from "@/contracts/shared/chat";
import { requiredText } from "@/core/company/fields";

export { MESSAGE_MAX };

/** The message box: some text, up to `MESSAGE_MAX` characters. */
export const messageSchema = z.object({ message: requiredText(MESSAGE_MAX, "Escriba su pregunta.") });
