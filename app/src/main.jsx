import "@mantine/core/styles.css";
import "@mantine/notifications/styles.css";
import "./estilo.css";

import { MantineProvider, createTheme } from "@mantine/core";
import { ModalsProvider } from "@mantine/modals";
import { Notifications } from "@mantine/notifications";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App.jsx";

// Identidade do Como Faz: verde petroleo (confianca, calma) e laranja so para o toque.
const tema = createTheme({
  primaryColor: "petroleo",
  colors: {
    petroleo: ["#e6f2f0", "#cfe4e0", "#a1c9c2", "#6fada3", "#47958a", "#2e877b", "#1e7f73", "#0f6d62", "#0b5d57", "#004f48"],
    toque: ["#fff1e7", "#ffe0cf", "#ffbf9d", "#ff9b67", "#ff7d3a", "#ff6b1a", "#ff600c", "#e44f00", "#cb4500", "#b13800"],
  },
  primaryShade: 8,
  fontFamily: "'Noto Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  headings: { fontFamily: "'Noto Sans', system-ui, sans-serif", fontWeight: "700" },
  defaultRadius: "md",
  fontSizes: { xs: "0.85rem", sm: "0.95rem", md: "1.05rem", lg: "1.2rem", xl: "1.4rem" },
  components: {
    Button: { defaultProps: { size: "md" } },
    TextInput: { defaultProps: { size: "md" } },
    PasswordInput: { defaultProps: { size: "md" } },
    Textarea: { defaultProps: { size: "md" } },
  },
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <MantineProvider theme={tema}>
      <ModalsProvider>
        <Notifications position="top-center" />
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </ModalsProvider>
    </MantineProvider>
  </StrictMode>,
);
