import { z } from "zod";

/** Indian delivery details. The patterns are shared by the form inputs (browser check) and the server schemas. */
export const MOBILE_PATTERN = "(\\+?91[\\s\\-]?|0)?[6-9]([\\s\\-]?[0-9]){9}";
export const PIN_PATTERN = "[1-9][0-9]{2}\\s?[0-9]{3}";
export const MOBILE_HINT = "Enter a 10 digit mobile number, for example 98765 43210.";
export const PIN_HINT = "Enter a 6 digit PIN code, for example 638001.";

/** A mobile number, saved as its 10 digits. */
export const mobileField = z
  .string()
  .trim()
  .max(20, MOBILE_HINT)
  .regex(new RegExp(`^${MOBILE_PATTERN}$`), MOBILE_HINT)
  .transform((v) => v.replace(/\D/g, "").slice(-10));

/** A PIN code, saved as its 6 digits. */
export const pinField = z
  .string()
  .trim()
  .regex(new RegExp(`^${PIN_PATTERN}$`), PIN_HINT)
  .transform((v) => v.replace(/\s/g, ""));
