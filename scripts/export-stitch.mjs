#!/usr/bin/env node
/**
 * Export the CHROMEWELL Stitch project into /stitch so the whole team
 * (and their agents) get the design context without needing MCP access.
 *
 * Usage:
 *   STITCH_API_KEY=... node scripts/export-stitch.mjs
 *   # or, locally, the key is read from ~/.config/opencode/stitch.key
 *
 * Optional env:
 *   STITCH_PROJECT_ID  defaults to the Chromewell project
 *   STITCH_MCP_URL     defaults to https://stitch.googleapis.com/mcp
 *   STITCH_NO_SHOTS=1  skip screenshot downloads
 */

import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "stitch");
const SCREENS_DIR = join(OUT, "screens");

const PROJECT_ID = process.env.STITCH_PROJECT_ID || "13187794138334905680";
const MCP_URL = process.env.STITCH_MCP_URL || "https://stitch.googleapis.com/mcp";

const SLUGS = {
  0: "00-landing",
  1: "01-name",
  2: "02-human",
  3: "02-human-alt",
  4: "03-consent",
  5: "04-pawn-shop",
  6: "05-neural-id",
  7: "06-checkout",
  8: "07-exit",
  9: "08-ending",
};

async function getKey() {
  if (process.env.STITCH_API_KEY) return process.env.STITCH_API_KEY.trim();
  const path = join(homedir(), ".config/opencode/stitch.key");
  try {
    return (await readFile(path, "utf8")).trim();
  } catch {
    throw new Error(
      "No Stitch API key. Set STITCH_API_KEY or create ~/.config/opencode/stitch.key",
    );
  }
}

const KEY = await getKey();
let rpcId = 0;

async function rpc(method, params) {
  const res = await fetch(MCP_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "X-Goog-Api-Key": KEY,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }),
  });
  if (!res.ok) {
    throw new Error(`Stitch ${method} failed: HTTP ${res.status} ${await res.text()}`);
  }
  const body = await res.json();
  if (body.error) throw new Error(`Stitch ${method}: ${JSON.stringify(body.error)}`);
  return body.result;
}

async function callTool(name, args) {
  const result = await rpc("tools/call", { name, arguments: args });
  if (result.structuredContent && Object.keys(result.structuredContent).length) {
    return result.structuredContent;
  }
  const text = result.content?.find((c) => c.type === "text")?.text;
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { text };
  }
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/^chromewell\s*[—-]\s*/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

async function maybeDownscale(file) {
  if (process.platform !== "darwin") return;
  try {
    execFileSync("sips", ["-Z", "1440", file, "--out", file], {
      stdio: "ignore",
    });
  } catch {
    // sips is optional; full-size screenshots are fine.
  }
}

function esc(value) {
  return String(value ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
}

await mkdir(SCREENS_DIR, { recursive: true });

console.log(`Exporting Stitch project ${PROJECT_ID} -> stitch/`);

const project = await callTool("get_project", {
  name: `projects/${PROJECT_ID}`,
});
const listed = await callTool("list_screens", { projectId: PROJECT_ID });
const screens = listed.screens || [];
if (!screens.length) throw new Error("No screens returned by Stitch.");

const manifest = {
  source: "Stitch MCP",
  projectId: PROJECT_ID,
  projectTitle: project?.title || "Chromewell Cyberware Onboarding Portal",
  exportedAt: new Date().toISOString(),
  note: "Raw design exports. Not used by the Vite build; reference only.",
  screens: [],
};

for (const [index, screen] of screens.entries()) {
  const slug = SLUGS[index] || `${String(index).padStart(2, "0")}-${slugify(screen.title)}`;
  const entry = {
    index,
    slug,
    title: screen.title,
    device: screen.deviceType,
    width: screen.width,
    height: screen.height,
    resource: screen.name,
    html: null,
    screenshot: null,
  };

  if (screen.htmlCode?.name) {
    const file = `${slug}.html`;
    const data = await callTool("download_file", { name: screen.htmlCode.name });
    if (data?.html) {
      await writeFile(join(SCREENS_DIR, file), data.html);
      entry.html = `screens/${file}`;
      console.log(`  ✓ ${file} (${Math.round(data.html.length / 1024)} KB)`);
    }
  }

  if (!process.env.STITCH_NO_SHOTS && screen.screenshot?.name) {
    const file = `${slug}.png`;
    try {
      const data = await callTool("download_file", { name: screen.screenshot.name });
      if (data?.image) {
        const path = join(SCREENS_DIR, file);
        await writeFile(path, Buffer.from(data.image, "base64"));
        await maybeDownscale(path);
        entry.screenshot = `screens/${file}`;
        console.log(`  ✓ ${file}`);
      }
    } catch (error) {
      console.warn(`  ! screenshot failed for ${slug}: ${error.message}`);
    }
  }

  manifest.screens.push(entry);
}

await writeFile(join(OUT, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);

const rows = manifest.screens
  .map(
    (s) =>
      `| ${s.index} | [${esc(s.title)}](${s.html || "#"}) | ${s.device || "—"} | ${s.width || "—"}×${s.height || "—"} | ${s.screenshot ? `[png](${s.screenshot})` : "—"} |`,
  )
  .join("\n");

await writeFile(
  join(OUT, "README.md"),
  `# Stitch exports — CHROMEWELL

Raw exports from the **${manifest.projectTitle}** project, kept in-repo so the
team and their coding agents have the full screen context without needing MCP
access.

- **Project ID:** \`${PROJECT_ID}\`
- **Exported:** ${manifest.exportedAt}
- **Source:** Stitch MCP (\`${MCP_URL}\`)

## Screens

| # | Title | Device | Size | Screenshot |
|---|-------|--------|------|------------|
${rows}

Each \`.html\` file is a standalone Stitch export (Tailwind CDN, Google Fonts,
inline scripts). Treat them as **design reference**, not production code — the
real app is a hand-built Vite + vanilla JS implementation.

## Refresh

\`\`\`bash
STITCH_API_KEY=... npm run stitch:export
\`\`\`

The key is also read from \`~/.config/opencode/stitch.key\` when present.
See \`DESIGN.md\` for the distilled design system and per-screen notes.
`,
);

console.log(`\nDone. ${manifest.screens.length} screens exported to stitch/.`);
