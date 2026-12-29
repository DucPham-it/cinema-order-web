import { createVercelConfig } from "./vercel-config.mjs";

export const config = createVercelConfig(process.env.CORE_API_ORIGIN);
