import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig(({ command, isPreview }) => ({
  base: command === "build" || isPreview ? "/clauseguard-ai/" : "/",
  plugins: [react(), tailwind()],
}));
