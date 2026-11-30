import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export function orbitPwa() {
  return {
    name: "orbit-pwa",
    apply: "build",
    async writeBundle({ dir }, bundle) {
      const assets = [
        ...Object.keys(bundle).filter((name) => !name.endsWith(".map")),
        "manifest.webmanifest",
        "icons/orbit-192.png",
        "icons/orbit-512.png",
        "media/default-orbit.svg",
        "media/default-orbit.webm",
      ].sort();
      const worker = await readFile(new URL("./service-worker.js", import.meta.url), "utf8");
      const hash = createHash("sha256").update(worker);
      for (const asset of assets) {
        hash.update(asset).update(await readFile(join(dir, asset)));
      }
      const version = hash.digest("hex").slice(0, 16);
      await writeFile(
        join(dir, "sw.js"),
        `const version = ${JSON.stringify(version)};\nconst assets = ${JSON.stringify(assets)};\n${worker}`,
      );
    },
  };
}
