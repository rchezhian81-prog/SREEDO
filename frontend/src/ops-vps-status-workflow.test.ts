// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Static security contract for the read-only VPS diagnostic workflow
 * (`.github/workflows/ops-vps-status.yml`). vitest runs from the frontend package
 * root, so the workflow lives one level up. These assertions prove — without ever
 * running the workflow — that it is manual-only, least-privilege, pinned, input-
 * free, non-mutating, and emits classifications/counts rather than secret values.
 */

const WF = readFileSync(
  join(process.cwd(), "..", ".github", "workflows", "ops-vps-status.yml"),
  "utf8"
);

describe("ops-vps-status — trigger is manual-only", () => {
  it("triggers on workflow_dispatch", () => {
    expect(WF).toMatch(/on:\s*\n\s*workflow_dispatch:/);
  });
  it("never runs on push / pull_request / schedule / workflow_call", () => {
    expect(WF).not.toMatch(/^\s{2}push:/m);
    expect(WF).not.toMatch(/^\s{2}pull_request:/m);
    expect(WF).not.toMatch(/^\s{2}schedule:/m);
    expect(WF).not.toMatch(/^\s{2}workflow_call:/m);
  });
  it("declares no workflow inputs (no user-supplied text reaches the shell)", () => {
    expect(WF).not.toMatch(/inputs:/);
  });
});

describe("ops-vps-status — least privilege + guards", () => {
  it("grants contents: read and no write permission anywhere", () => {
    expect(WF).toMatch(/permissions:\s*\n\s*contents:\s*read/);
    expect(WF).not.toMatch(/:\s*write\b/);
  });
  it("targets the protected production environment", () => {
    expect(WF).toMatch(/environment:\s*production/);
  });
  it("has a short timeout and single-run, non-cancelling concurrency", () => {
    expect(WF).toMatch(/timeout-minutes:\s*5/);
    expect(WF).toMatch(/concurrency:/);
    expect(WF).toMatch(/group:\s*ops-vps-status-production/);
    expect(WF).toMatch(/cancel-in-progress:\s*false/);
  });
  it("is OFF by default behind an explicit repo variable", () => {
    expect(WF).toMatch(/if:\s*\$\{\{\s*vars\.OPS_STATUS_ENABLED\s*==\s*'true'\s*\}\}/);
  });
  it("runs `set -Eeuo pipefail` and fails safely on a missing repo", () => {
    expect(WF).toContain("set -Eeuo pipefail");
    expect(WF).toContain("is absent or not a git repository");
  });
});

describe("ops-vps-status — pinned actions, no floating tags", () => {
  it("pins appleboy/ssh-action to a full 40-hex commit SHA", () => {
    expect(WF).toMatch(/appleboy\/ssh-action@[0-9a-f]{40}\b/);
  });
  it("pins to the resolved v1.2.0 commit", () => {
    expect(WF).toContain("appleboy/ssh-action@7eaf76671a0d7eec5d98ee897acda4f968735a17");
  });
  it("uses no floating action tags (@main/@master/@vN)", () => {
    expect(WF).not.toMatch(/uses:[^\n]*@v\d/);
    expect(WF).not.toMatch(/uses:[^\n]*@(main|master)\b/);
  });
});

describe("ops-vps-status — no forbidden mutations", () => {
  const forbidden: [string, RegExp][] = [
    ["git pull", /git\s+pull\b/],
    ["git checkout", /git\s+checkout\b/],
    ["git reset", /git\s+reset\b/],
    ["git clean", /git\s+clean\b/],
    ["compose up/down/restart/build/pull", /docker\s+compose\s+(up|down|restart|build|pull)\b/],
    ["docker-compose up/down/restart/build/pull", /docker-compose\s+(up|down|restart|build|pull)\b/],
    ["docker build", /docker\s+build\b/],
    ["sudo", /\bsudo\b/],
    ["rm -", /\brm\s+-/],
    ["crontab edit", /crontab\s+-[^l]/],
    ["cat .env", /cat\s+[^\n]*\.env\b/],
    ["bare printenv dump", /printenv\s*(\n|$)/],
  ];
  it("contains none of the forbidden mutation/exposure commands", () => {
    for (const [label, re] of forbidden) expect(WF, label).not.toMatch(re);
  });
  it("only performs a read-only git fetch (allowed)", () => {
    expect(WF).toMatch(/git fetch --quiet origin main/);
  });
});

describe("ops-vps-status — no secret/value exposure; outputs are classifications", () => {
  it("never echoes a secret or the captured env value", () => {
    expect(WF).not.toMatch(/echo\s+[^\n]*\$\{\{\s*secrets\./);
    expect(WF).not.toMatch(/echo\s+"?\$v"?\b/);
  });
  it("references secrets only as SSH action inputs, never in the script body", () => {
    // secrets appear only on host/username/key/port input lines
    const secretLines = WF.split("\n").filter((l) => /\$\{\{\s*secrets\./.test(l));
    for (const l of secretLines) expect(l).toMatch(/^\s*(host|username|key|port):/);
  });
  it("emits ON/OFF, SET/BLANK and *_count classifications", () => {
    expect(WF).toMatch(/ON"?;.*OFF|echo "\$var: ON"/s);
    expect(WF).toMatch(/SET|BLANK/);
    expect(WF).toMatch(/_count:/);
    expect(WF).toMatch(/seeded_identity_match_count/);
  });
  it("uploads no artifacts/logs of VPS output", () => {
    expect(WF).not.toMatch(/upload-artifact/);
  });
});
