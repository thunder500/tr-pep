// One-off: regenerate src/routeTree.gen.ts after adding route files, without
// booting the full vite dev/build. Mirrors what the TanStack Start vite plugin
// does at dev/build time. Usage: cd frontstore && bun run scripts/gen-routes.ts
// Resolved via the bun store path: @tanstack/router-generator is a transitive
// dep of @tanstack/router-plugin and is not symlinked at the package root.
import { Generator, getConfig } from "../../node_modules/.bun/@tanstack+router-generator@1.166.36+759ce506b1ed1a42/node_modules/@tanstack/router-generator/dist/esm/index.js";

const root = process.cwd();
const config = getConfig({ target: "react" }, root);
const generator = new Generator({ config, root });
await generator.run();
console.log("Regenerated route tree:", config.generatedRouteTree);
