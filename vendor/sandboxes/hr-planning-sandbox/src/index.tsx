import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { ErrorBoundary } from "react-error-boundary";
import ErrorFallback from "@/components/ErrorFallback";
import App from "./app";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MemoryRouter>
      <ErrorBoundary
        FallbackComponent={ErrorFallback}
      >
        <App />
      </ErrorBoundary>
    </MemoryRouter>
  </StrictMode>,
);
