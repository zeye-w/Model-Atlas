import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { staticAssetsAdapter } from "@vinext/cloudflare/cache/static-assets-adapter";
import { applyBuildEnv } from "./build-info";

// Must run before vinext() collects NEXT_PUBLIC_* variables.
applyBuildEnv();

export default defineConfig({
  plugins: [
    // The free Workers plan allows 10 ms of CPU per request, and rendering a
    // page with its KaTeX formulas on every visit can cost more. Render
    // the pages once at build time and serve the stored HTML/RSC from the
    // static assets; a new deployment replaces them. Pages that read
    // searchParams (/models) still render per request.
    vinext({
      prerender: true,
      cache: { cdn: staticAssetsAdapter() },
    }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
