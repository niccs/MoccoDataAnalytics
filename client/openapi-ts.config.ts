import { defineConfig } from "@hey-api/openapi-ts";

export default defineConfig({
  input: "http://localhost:3001/api/docs.json",
  output: {
    path: "src/api/gen",
    format: "prettier",
  },
  plugins: ["@hey-api/typescript"],
});
