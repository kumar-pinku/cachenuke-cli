import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { loadConfig } from "./config";

async function writeTempConfig(dir: string, name: string, content: string): Promise<string> {
  const file = path.join(dir, name);
  await fs.writeFile(file, content, "utf8");
  return file;
}

test("loadConfig reads explicit config and validates fields", async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cachenuke-config-"));
  const configPath = path.join(tempDir, "custom-config.json");

  await fs.writeFile(
    configPath,
    JSON.stringify({
      defaultTargets: ["workspace", "npm"],
      excludedTargets: ["temp"],
      excludedPaths: ["./dist"],
      exactFiles: true,
      interactive: false,
    }),
    "utf8"
  );

  const { config, path: resolvedPath } = await loadConfig(tempDir, "./custom-config.json");

  assert.equal(resolvedPath, configPath);
  assert.deepEqual(config.defaultTargets, ["workspace", "npm"]);
  assert.deepEqual(config.excludedTargets, ["temp"]);
  assert.deepEqual(config.excludedPaths, ["./dist"]);
  assert.equal(config.exactFiles, true);
  assert.equal(config.interactive, false);
});

test("loadConfig returns empty config when no file exists", async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cachenuke-empty-"));
  const result = await loadConfig(tempDir);

  assert.equal(result.path, null);
  assert.deepEqual(result.config, {});
});

test("loadConfig discovers cachenuke.config.json automatically", async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cachenuke-auto-"));
  await writeTempConfig(tempDir, "cachenuke.config.json", JSON.stringify({ exactFiles: true }));
  const { config, path: configPath } = await loadConfig(tempDir);
  assert.equal(config.exactFiles, true);
  assert.ok(configPath?.endsWith("cachenuke.config.json"));
});

test("loadConfig discovers .cachenukerc.json automatically", async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cachenuke-rc-"));
  await writeTempConfig(tempDir, ".cachenukerc.json", JSON.stringify({ interactive: false }));
  const { config } = await loadConfig(tempDir);
  assert.equal(config.interactive, false);
});

test("loadConfig deduplicates string arrays", async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cachenuke-dedup-"));
  await writeTempConfig(tempDir, "cachenuke.config.json", JSON.stringify({ defaultTargets: ["npm", "npm", "yarn"] }));
  const { config } = await loadConfig(tempDir);
  assert.deepEqual(config.defaultTargets, ["npm", "yarn"]);
});

test("loadConfig throws on invalid JSON", async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cachenuke-badjson-"));
  await writeTempConfig(tempDir, "cachenuke.config.json", "{ not valid json }");
  await assert.rejects(() => loadConfig(tempDir), /Failed to parse config/);
});

test("loadConfig throws when root is not an object", async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cachenuke-badroot-"));
  await writeTempConfig(tempDir, "cachenuke.config.json", "[1, 2, 3]");
  await assert.rejects(() => loadConfig(tempDir), /Expected a JSON object/);
});

test("loadConfig throws on non-array string field", async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cachenuke-badfield-"));
  await writeTempConfig(tempDir, "cachenuke.config.json", JSON.stringify({ defaultTargets: "npm" }));
  await assert.rejects(() => loadConfig(tempDir), /defaultTargets/);
});

test("loadConfig throws on non-boolean field", async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cachenuke-badbool-"));
  await writeTempConfig(tempDir, "cachenuke.config.json", JSON.stringify({ exactFiles: "yes" }));
  await assert.rejects(() => loadConfig(tempDir), /exactFiles/);
});
