import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// base "./" so the built site works from any folder, including a GitHub Pages project path.
export default defineConfig({
  base: "./",
  plugins: [react()],
  test: { environment: "node" },
});
