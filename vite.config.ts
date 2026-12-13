import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// base "./" so the built site works from any folder, including a GitHub Pages project path.
export default defineConfig({
  base: "./",
  plugins: [
    react(),
    // Installable app + offline. The service worker precaches the app itself (code, styles,
    // fonts, icons) and keeps big or optional files (Plotly, lesson figures, thumbnails) once
    // they've been opened. A new deploy waits for the user's OK (components/UpdatePrompt.tsx).
    VitePWA({
      registerType: "prompt",
      injectRegister: false, // registered from UpdatePrompt
      includeAssets: ["icon.png", "apple-touch-icon.png"],
      manifest: {
        name: "Calculus Practice",
        short_name: "Calc Practice",
        description: "Lessons, flashcards, quizzes and interactive graphs for Calc 1 and Calc 2.",
        start_url: "./",
        scope: "./",
        display: "standalone",
        background_color: "#1c1c1c",
        theme_color: "#1c1c1c",
        categories: ["education"],
        icons: [
          { src: "pwa-192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512.png", sizes: "512x512", type: "image/png" },
          { src: "pwa-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // KaTeX ships each font three ways; browsers that run service workers all use woff2.
        globPatterns: ["index.html", "**/*.{js,css,woff2}", "assets/OpenSans-*.ttf", "icon.png", "pwa-*.png"],
        globIgnores: ["**/Plot-*.js"], // Plotly (~4.6 MB): cached the first time Graphs opens
        navigateFallback: "index.html",
        // Real files Google and others fetch directly: never answer them with the app.
        navigateFallbackDenylist: [/google[0-9a-f]+\.html$/, /\.xml$/, /\.txt$/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/assets\/Plot-[^/]+\.js$/,
            handler: "CacheFirst", // the name changes with every new version, so it never goes stale
            options: { cacheName: "plotly", expiration: { maxEntries: 2 } },
          },
          {
            urlPattern: /\/(figures|thumbnails)\/[^/]+\.png$/,
            handler: "StaleWhileRevalidate",
            options: { cacheName: "images", expiration: { maxEntries: 200 } },
          },
        ],
      },
    }),
  ],
  test: { environment: "node" },
});
