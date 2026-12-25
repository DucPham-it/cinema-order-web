import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { GoogleOAuthProvider } from "@react-oauth/google";

import { router } from "./app/router.jsx";
import "./styles.css";
import { AppProviders } from "./app/providers.jsx";

const googleClientId =
  import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

const app = (
  <AppProviders>
    <RouterProvider router={router} />
  </AppProviders>
);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    {googleClientId ? (
      <GoogleOAuthProvider clientId={googleClientId}>
        {app}
      </GoogleOAuthProvider>
    ) : app}
  </StrictMode>,
);