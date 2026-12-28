// Runs after `next build` and makes .next/standalone ready to zip and deploy.
import { cpSync, rmSync } from "node:fs";

const standalone = ".next/standalone";

// Next.js leaves CSS, browser JavaScript and public files (the icons) out of this
// folder. Copy them in.
cpSync(".next/static", `${standalone}/.next/static`, { recursive: true });
cpSync("public", `${standalone}/public`, { recursive: true });

// The image library contains a binary for THIS computer's operating system, which
// would not run on Linux in Azure. We don't use it (see next.config.ts).
for (const folder of ["sharp", "@img"]) {
  rmSync(`${standalone}/node_modules/${folder}`, { recursive: true, force: true });
}
