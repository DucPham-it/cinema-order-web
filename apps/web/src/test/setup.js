import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
// Default RTL session: signed-out fixture. Tests override this for restore/race cases.
vi.mock("../api/client.js", async importOriginal => ({
  ...await importOriginal(), restoreSession: vi.fn().mockRejectedValue(new Error("Signed-out test fixture")),
}));
afterEach(cleanup);
