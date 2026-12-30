import { generateKeyPairSync, randomBytes } from "node:crypto";

const secret = () => randomBytes(32).toString("base64");

export function seedEnv(password) {
  return {
    TEST_SEED_PASSWORD: password || secret(),
    CORE_CREDENTIAL_KEY: secret(),
    TICKET_SECRET: secret(),
  };
}

export function composeEnv(source = {}) {
  const coreKeys = generateKeyPairSync("ed25519");
  const paymentKeys = generateKeyPairSync("ed25519");

  return {
    ...seedEnv(source.TEST_SEED_PASSWORD),

    JWT_ACCESS_SECRET: secret(),
    CORE_OUTBOX_KEY: secret(),

    CORE_TO_NOTIFICATION_API_KEY: secret(),
    CORE_TO_PAYMENT_API_KEY: secret(),
    PAYMENT_TO_CORE_API_KEY: secret(),
    PAYMENT_WEBHOOK_HMAC_SECRET: secret(),

    CORE_SERVICE_PRIVATE_KEY: coreKeys.privateKey.export({
      type: "pkcs8",
      format: "pem",
    }),
    CORE_SERVICE_PUBLIC_KEY: coreKeys.publicKey.export({
      type: "spki",
      format: "pem",
    }),

    PAYMENT_SERVICE_PRIVATE_KEY: paymentKeys.privateKey.export({
      type: "pkcs8",
      format: "pem",
    }),
    PAYMENT_SERVICE_PUBLIC_KEY: paymentKeys.publicKey.export({
      type: "spki",
      format: "pem",
    }),
  };
}