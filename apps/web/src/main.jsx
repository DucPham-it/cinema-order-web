
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";

import { router } from "./app/router.jsx";
import { AppProviders } from "./app/providers.jsx";
import { initializeLanguage } from "./lib/i18n.js";
import "./styles.css";

void initializeLanguage().then(() => {
  createRoot(document.getElementById("root")).render(
    <StrictMode>
      <AppProviders>
        <RouterProvider router={router} />
      </AppProviders>
    </StrictMode>,
  );
});
