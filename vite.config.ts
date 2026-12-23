import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Relative base so dist/ works from any subpath, including GitHub Pages.
export default defineConfig({ base: "./", plugins: [react()] });
