import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";

// Standard TanStack Start config (de-Lovable). The SSR server entry is
// auto-detected from src/server.ts and the start instance from src/start.ts.
export default defineConfig({
  // The shared "customer" package lives in a sibling folder (../customer), so
  // allow Vite to read source from the monorepo root.
  server: { fs: { allow: [".."] } },
  // Guarantee a single React instance across frontstore + the customer module
  // so hooks and the auth context work.
  resolve: { dedupe: ["react", "react-dom"] },
  plugins: [
    tsConfigPaths(),
    tailwindcss(),
    tanstackStart(),
    nitro(),
    viteReact(),
  ],
});
