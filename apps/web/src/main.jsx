import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { router } from "./app/router.jsx";
import "./styles.css";
import { AppProviders } from "./app/providers.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode><AppProviders><RouterProvider router={router} /></AppProviders></StrictMode>,
);
