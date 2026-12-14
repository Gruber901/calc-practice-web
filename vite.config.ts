import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { previewPages } from "./scripts/preview-pages";
import { csp } from "./scripts/csp";

// base "./" so the built site works from any folder, including a GitHub Pages project path.
export default defineConfig({
  base: "./",
  plugins: [
    react(),
    csp(), // Content-Security-Policy <meta> in the built index.html (scripts/csp.ts)
    previewPages(), // l/<lesson>/ and g/<graph>/ pages for link previews (before VitePWA, which lists them)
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
        globPatterns: ["index.html", "[lg]/*/index.html", "**/*.{js,css,woff2}", "assets/OpenSans-*.ttf", "icon.png", "pwa-*.png"],
        // Plotly (~4.6 MB) and the typed-answer box with its checker: cached on first use.
        globIgnores: ["**/plotly-*.js", "**/mathlive-*.js"],
        navigateFallback: "index.html",
        // Real files Google and others fetch directly: never answer them with the app.
        // The preview pages are pages of their own (precached above), never the app.
        navigateFallbackDenylist: [/google[0-9a-f]+\.html$/, /\.xml$/, /\.txt$/, /\/[lg]\/[^/]+\/?(index\.html)?$/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/assets\/plotly-[^/]+\.js$/,
            handler: "CacheFirst", // a new Plotly gets a new name, so a cached copy is never stale
            options: { cacheName: "plotly", expiration: { maxEntries: 2 } },
          },
          {
            urlPattern: /\/assets\/mathlive-[^/]+\.js$/,
            handler: "CacheFirst", // named by content, like Plotly
            options: { cacheName: "mathlive", expiration: { maxEntries: 4 } },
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
  // Plotly in a chunk of its own, so its file name (and the offline copy of it) only changes
  // when the Plotly package does, not with every edit to our graph code. Likewise MathLive and
  // the Compute Engine (typed answers, loaded only by a "Type your answer" quiz).
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "plotly", test: /plotly\.js-dist-min/ },
            { name: "mathlive", test: /node_modules[\\/](mathlive|@cortex-js|@arnog|complex\.js)[\\/]/ },
          ],
        },
      },
    },
  },
  test: { environment: "node" },
});
