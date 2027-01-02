#!/usr/bin/env node
/**
 * Runs every BRD conformance check and reports one verdict.
 *
 * The .jsx and .mjs checks import the app's own modules, which use
 * bundler-style extensionless imports and JSON imports, so each is bundled
 * with esbuild first rather than run directly through Node.
 *
 *   seed     referential integrity + BRD value domains over src/db/seed.json
 *   rram     the derived catalogue and all 13 role rows against BRD §4.4/§4.2
 *   access   per-role scope resolution, §4.4 department isolation, nav wiring
 *   render   every screen server-rendered for every role that can reach it
 *   forms    every module's create and edit form, covering all field types
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const require = createRequire(import.meta.url);
const CHECKS = [
  { name: "seed", file: "verify-seed.py", runner: "python" },
  { name: "rram", file: "verify-rram.mjs", runner: "bundle" },
  { name: "access", file: "verify-access.mjs", runner: "bundle" },
  { name: "render", file: "verify-render.jsx", runner: "bundle" },
  { name: "forms", file: "verify-forms.jsx", runner: "bundle" },
  { name: "login", file: "verify-login.jsx", runner: "bundle" },
  { name: "branding", file: "verify-branding.mjs", runner: "bundle" },
  { name: "assistant", file: "verify-assistant.mjs", runner: "bundle" },
  { name: "i18n", file: "verify-i18n.mjs", runner: "bundle" },
  { name: "licensing", file: "verify-licensing.mjs", runner: "bundle" },
  { name: "sod", file: "verify-sod.mjs", runner: "bundle" },
  { name: "governance", file: "verify-governance.mjs", runner: "bundle" },
];

const indent = (text) =>
  text
    .split("\n")
    .map((line) => `         ${line}`)
    .join("\n");

/**
 * Bundles are written inside the project rather than to the system temp dir:
 * react and react-dom stay external so the real installed copies are used,
 * and Node can only resolve those from a path under this package.
 */
const work = join(HERE, "..", "..", "node_modules", ".komorebi-verify");
mkdirSync(work, { recursive: true });
const verbose = process.argv.includes("--verbose");
const failures = [];

for (const check of CHECKS) {
  process.stdout.write(`${check.name.padEnd(8)} `);

  try {
    let output;

    if (check.runner === "python") {
      output = execFileSync(process.env.PYTHON || (process.platform === "win32" ? "python" : "python3"), [join(HERE, check.file)], {
        encoding: "utf8",
      });
    } else {
      const out = join(work, `${check.name}.mjs`);
      execFileSync(
        process.execPath,
        [
          require.resolve("esbuild/bin/esbuild"),
          join(HERE, check.file),
          "--bundle",
          "--platform=node",
          "--format=esm",
          "--loader:.json=json",
          "--jsx=automatic",
          // Prefer each package's ESM entry (module) so libraries like Recharts
          // resolve to their es6 build rather than a CJS one that would break
          // under --format=esm.
          "--main-fields=module,main",
          "--external:react",
          "--external:react-dom",
          // A require() shim for any residual CJS deps bundled in (Recharts
          // pulls use-sync-external-store, which calls require('react')).
          "--banner:js=import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);",
          "--sourcemap=inline",
          "--log-level=error",
          `--outfile=${out}`,
        ],
        { encoding: "utf8", stdio: ["ignore", "ignore", "inherit"] },
      );
      output = execFileSync("node", ["--enable-source-maps", out], {
        encoding: "utf8",
      });
    }

    const last = output.trim().split("\n").at(-1);
    console.log(`PASS  ${last}`);
    if (verbose) console.log(indent(output));
  } catch (error) {
    const text = `${error.stdout ?? ""}${error.stderr ?? ""}`.trim();
    console.log("FAIL");
    console.log(indent(text || String(error.message)));
    failures.push(check.name);
  }
}

rmSync(work, { recursive: true, force: true });

console.log();
if (failures.length) {
  console.log(`${failures.length} check(s) failed: ${failures.join(", ")}`);
  process.exit(1);
}
console.log(`All ${CHECKS.length} BRD conformance checks pass.`);
