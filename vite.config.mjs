import { defineConfig } from "vite";
export default defineConfig({
  resolve: {
    alias: [{ find: /^react-native$/, replacement: "react-native-web" }],
    extensions: [
      ".web.tsx",
      ".web.ts",
      ".web.js",
      ".tsx",
      ".ts",
      ".jsx",
      ".js",
      ".json",
    ],
  },
  define: {
    global: "globalThis",
    __DEV__: false,
    "process.env.NODE_ENV": '"production"',
  },
  esbuild: { jsx: "automatic" },
  build: {
    commonjsOptions: { transformMixedEsModules: true, ignoreTryCatch: true },
  },
});
