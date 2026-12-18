// N5 integrates module exports here after the owner hands them over.
// Each export: { service: "core"|"payment"|"notification", routes: [...] }.
// Business schemas/route metadata remain owned by N1–N4.
import { authModule } from "../schemas/auth.metadata.js";
import { usersModule } from "../schemas/users.metadata.js";
import { notificationModule } from "../schemas/notification.metadata.js";

export const modules = [authModule, usersModule, notificationModule];
