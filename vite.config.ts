import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // puzzles.json is read straight from the extractor so there is only one copy
  server: { fs: { allow: [".", "../extractor/puzzles.json"] } },
});
