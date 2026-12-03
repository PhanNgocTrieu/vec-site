import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
    resolve: {
        alias: {
            "@": fileURLToPath(new URL("./src", import.meta.url)),
            "@tests": fileURLToPath(new URL("./tests", import.meta.url)),
            "@fake-data": fileURLToPath(
                new URL("./fake-data", import.meta.url),
            ),
        },
    },
    test: {
        include: ["tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx"],
        environment: "node",
    },
});
