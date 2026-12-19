import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";

const setup = await import(pathToFileURL(resolve("scripts/prepare-local-environment.mjs")).href);

test("first run prepares a workspace and only refreshes installer-managed policy", async t => {
  const base = resolve("codex-generated/first-run-tests");
  await mkdir(base, { recursive: true });
  const directory = await mkdtemp(join(base, "case-"));
  t.after(async () => {
    assert.equal(dirname(directory), base);
    await rm(directory, { recursive: true, force: true });
  });
  const workspace = join(directory, "Workspace");
  const policyFile = join(directory, "workspaces.json.host-policy.json");
  assert.equal(setup.prepareWorkspace(directory, workspace, {}), "created");
  assert.deepEqual(JSON.parse(await readFile(join(directory, "workspaces.json"), "utf8")), [
    { id: "local-workspace", root: workspace },
    { kind: "project_root", root: workspace }
  ]);
  const initial = JSON.parse(await readFile(policyFile, "utf8"));
  assert.deepEqual(initial.write_roots, [workspace]);
  assert.equal(initial.commands_enabled, false);

  const browser = { enabled: true, opencli_context: "edge-profile" };
  assert.equal(setup.prepareWorkspace(directory, workspace, { browser }), "updated");
  assert.equal(setup.prepareWorkspace(directory, workspace, {}), "ready");
  const configured = JSON.parse(await readFile(policyFile, "utf8"));
  assert.deepEqual(configured.browser, browser);
  const userEdited = JSON.stringify({ ...configured, write_roots: [] });
  await writeFile(policyFile, userEdited);
  assert.equal(setup.prepareWorkspace(directory, workspace, { desktop: { enabled: true } }), "existing");
  assert.equal(await readFile(policyFile, "utf8"), userEdited);
});
