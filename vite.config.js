import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * Dev-only endpoint that persists records into src/db/seed.json.
 *
 * The browser can't write to disk, so the app POSTs new records here and this
 * middleware merges them into the seed file and bumps meta.version (which makes
 * every client reseed on next load). Active only under `npm run dev` — it is
 * never part of the production build.
 *
 * POST /__save-seed  body: { collection: "catrec-3915", record: {...} }
 *   or               body: { collection, records: [ {...}, ... ] }
 */
function seedWriterPlugin() {
  const seedPath = fileURLToPath(
    new URL("./src/db/seed.json", import.meta.url),
  );

  return {
    name: "seed-writer",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__save-seed", (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.end("Method Not Allowed");
          return;
        }
        let body = "";
        req.on("data", (chunk) => {
          body += chunk;
          if (body.length > 5_000_000) req.destroy(); // 5MB guard
        });
        req.on("end", () => {
          try {
            const { collection, record, records } = JSON.parse(body || "{}");
            if (!collection || !/^[\w-]+$/.test(collection)) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: "bad collection" }));
              return;
            }
            const incoming = records ?? (record ? [record] : []);
            if (incoming.length === 0) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: "no records" }));
              return;
            }

            const db = JSON.parse(readFileSync(seedPath, "utf8"));
            const list = Array.isArray(db[collection]) ? db[collection] : [];
            // Upsert by id so re-saving an edited record replaces it.
            for (const rec of incoming) {
              const i = list.findIndex((r) => r.id === rec.id);
              if (i >= 0) list[i] = rec;
              else list.push(rec);
            }
            db[collection] = list;
            db.meta = db.meta || {};
            db.meta.version = (db.meta.version || 0) + 1;

            writeFileSync(seedPath, JSON.stringify(db, null, 2) + "\n");
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(
              JSON.stringify({
                ok: true,
                collection,
                added: incoming.length,
                version: db.meta.version,
              }),
            );
          } catch (err) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: String(err) }));
          }
        });
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  // Relative asset paths so the build works whether it's served from the
  // domain root or from a subfolder (e.g. an S3 bucket's dist/ prefix).
  base: "./",
  plugins: [react(), tailwindcss(), seedWriterPlugin()],
  // strictPort makes Vite fail loudly if 4200 is taken instead of quietly
  // moving to the next free port.
  //
  // watch.ignored: the app persists created records back into src/db/seed.json
  // (via the seed-writer middleware). That file is a bundled import, so Vite
  // would otherwise see it change and force a full page reload every time you
  // save a record — which looked like the page "breaking" mid-create. Ignoring
  // it keeps the running session stable; the new data is picked up on the next
  // fresh load.
  server: {
    port: 4200,
    strictPort: true,
    watch: { ignored: ["**/src/db/seed.json"] },
  },
  preview: { port: 4200, strictPort: true },
});
