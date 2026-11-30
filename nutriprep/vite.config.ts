import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import type { Plugin } from "vite";
import fs from "node:fs";
import path from "node:path";

// reads and writes data.json in the project folder while `npm run dev` is running
function dataFile(): Plugin {
  const file = path.resolve(process.cwd(), "data.json");
  return {
    name: "data-file",
    configureServer(server) {
      server.middlewares.use("/api/data", (req, res) => {
        if (req.method === "GET") {
          res.setHeader("Content-Type", "application/json");
          res.end(fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");
          return;
        }
        if (req.method === "PUT") {
          let body = "";
          req.on("data", (chunk) => (body += chunk));
          req.on("end", () => {
            try {
              JSON.parse(body); // refuse to write broken JSON
              fs.writeFileSync(file, body);
              res.end("ok");
            } catch {
              res.statusCode = 400;
              res.end("bad json");
            }
          });
          return;
        }
        res.statusCode = 405;
        res.end();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  // Served from https://<user>.github.io/NutriPrep/ on GitHub Pages, so assets
  // must be requested under /NutriPrep/. Do NOT remove this or the deployed site
  // loads its JS/CSS from the wrong path and renders blank. Change only if the
  // repo is renamed.
  base: '/NutriPrep/',
  plugins: [react(), dataFile()],
  server: { watch: { ignored: ["**/data.json"] } },
});
