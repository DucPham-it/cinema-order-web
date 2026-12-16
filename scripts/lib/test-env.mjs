import { generateKeyPairSync, randomBytes } from "node:crypto";

const secret = () => randomBytes(32).toString("base64");

export function seedEnv(password) {
  return { W3_SEED_PASSWORD: password || secret(), CORE_CREDENTIAL_KEY: secret(), TICKET_SECRET: secret() };
}

export function composeEnv(source = {}) {
  const keys = generateKeyPairSync("ed25519");
  return {
    ...seedEnv(source.W3_SEED_PASSWORD), JWT_ACCESS_SECRET: secret(), CORE_OUTBOX_KEY: secret(),
    CORE_TO_NOTIFICATION_API_KEY: secret(),
    CORE_SERVICE_PRIVATE_KEY: keys.privateKey.export({ type: "pkcs8", format: "pem" }),
    CORE_SERVICE_PUBLIC_KEY: keys.publicKey.export({ type: "spki", format: "pem" }),
  };
}
