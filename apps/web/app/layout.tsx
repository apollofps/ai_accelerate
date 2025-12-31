import "./globals.css";
import type { ReactNode } from "react";
import { RumInit } from "./rum-init";

export const metadata = {
  title: "Compliance Copilot",
  description: "Active Observability demo with Datadog + Vertex AI",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <RumInit />
        {children}
      </body>
    </html>
  );
}

