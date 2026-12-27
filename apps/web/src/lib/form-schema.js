import { z } from "zod";

// Keep contract rules while giving form fields their existing localized errors.
export function formField(schema, message) {
  return z.transform((value, context) => {
    const result = schema.safeParse(value);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      context.addIssue({
        code: "custom",
        path: issue.path,
        message: typeof message === "function" ? message(issue) : message,
      });
    }
    return z.NEVER;
  });
}
