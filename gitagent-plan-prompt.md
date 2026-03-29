# gitagent Enhancement Plan — Antigravity Adapter + Nix/devenv Support + Shared Memory

## Context for the Agent

You are working on a fork of the [gitagent](https://github.com/open-gitagent/gitagent) repository.
gitagent is a framework-agnostic, git-native standard for defining AI agents as structured files in a
git repository. It supports exporting/running agents to/from Claude Code, OpenClaw, Gemini CLI,
OpenAI, CrewAI, Cursor, and others.

The repo is TypeScript + Node.js (ESM), built with `tsc`, CLI entry at `src/index.ts`, adapters in
`src/adapters/`, runners in `src/runners/`, and commands in `src/commands/`.

**Key existing files to read first (before making any changes):**
- `src/adapters/gemini.ts` — existing Gemini CLI adapter (exports to GEMINI.md + .gemini/settings.json)
- `src/adapters/openclaw.ts` — OpenClaw adapter with shared memory structure
- `src/runners/gemini.ts` — Gemini CLI runner
- `src/runners/openclaw.ts` — OpenClaw runner
- `src/adapters/index.ts` — adapter registry
- `src/commands/export.ts` — export command (switch/case for each adapter)
- `src/commands/run.ts` — run command (switch/case for each adapter)
- `package.json` — dependencies and build scripts

---

## Change 1 — Nix Flake + devenv Compatibility

### Goal
Make the project installable in NixOS and any Nix environment (nix shell, nix develop,
devenv shells) without requiring npm global install.

### Files to Create

#### `flake.nix`

```nix
{
  description = "gitagent — framework-agnostic, git-native AI agent standard";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs = { self, nixpkgs, flake-utils }:
    flake-utils.lib.eachDefaultSystem (system:
      let
        pkgs = nixpkgs.legacyPackages.${system};

        gitagent = pkgs.buildNpmPackage {
          pname = "gitagent";
          version = "0.1.7";                        # keep in sync with package.json
          src = ./.;
          npmDepsHash = pkgs.lib.fakeHash;           # run `nix build` once to get real hash
          NODE_OPTIONS = "--openssl-legacy-provider"; # needed for some older node crypto
          postInstall = ''
            wrapProgram $out/bin/gitagent \
              --prefix PATH : ${pkgs.lib.makeBinPath [ pkgs.nodejs ]}
          '';
          meta = {
            description = "framework-agnostic, git-native standard for AI agents";
            license = pkgs.lib.licenses.mit;
            mainProgram = "gitagent";
          };
        };

      in {
        packages.default = gitagent;
        packages.gitagent = gitagent;

        apps.default = flake-utils.lib.mkApp { drv = gitagent; };
        apps.gitagent = flake-utils.lib.mkApp { drv = gitagent; };

        devShells.default = pkgs.mkShell {
          buildInputs = with pkgs; [
            nodejs_22
            nodePackages.npm
            nodePackages.typescript
          ];
          shellHook = ''
            echo "gitagent dev shell — Node $(node --version)"
            echo "Run: npm install && npm run build"
          '';
        };
      });
}
```

#### `devenv.nix`

```nix
{ pkgs, ... }:
{
  packages = with pkgs; [
    nodejs_22
    nodePackages.typescript
  ];

  languages.javascript = {
    enable = true;
    npm.enable = true;
  };

  enterShell = ''
    echo "gitagent devenv — Node $(node --version)"
  '';

  scripts.build.exec = "npm run build";
  scripts.dev.exec   = "npm run dev";
  scripts.test.exec  = "npm run build && npm test";
}
```

#### `shell.nix` (legacy nix-shell fallback)

```nix
{ pkgs ? import <nixpkgs> {} }:
pkgs.mkShell {
  buildInputs = with pkgs; [ nodejs_22 nodePackages.npm nodePackages.typescript ];
}
```

### Notes
- After creating `flake.nix`, run `nix build` once; replace the `fakeHash` in `npmDepsHash`
  with the hash printed in the error message.
- Add `.devenv/` and `result` to `.gitignore`.
- Document Nix installation in `README.md` under a new "## Installation" section:
  ```bash
  # Nix flake (NixOS / nix develop)
  nix run github:your-fork/gitagent

  # devenv
  devenv shell
  ```

---

## Change 2 — Antigravity Adapter

### Background

Google Antigravity is an agentic layer on top of Gemini CLI. Key differences from the base
Gemini CLI adapter already in the repo (`src/adapters/gemini.ts`):

| Feature                  | Gemini CLI (`gemini.ts`) | Antigravity (new)                          |
|--------------------------|--------------------------|-------------------------------------------|
| Instructions file         | `GEMINI.md`              | `GEMINI.md` (same)                        |
| Settings                 | `.gemini/settings.json`  | `.gemini/settings.json` (same format)     |
| Persistent memory/brain  | ❌ none                  | `.gemini/antigravity/brain/*.md`          |
| Skills directory          | embedded in GEMINI.md    | `.agent/skills/<name>/SKILL.md`           |
| Config namespace          | top-level settings.json  | adds `antigravity: {}` key in settings    |

### Files to Create

#### `src/adapters/antigravity.ts`

Model this after `src/adapters/gemini.ts` but with these additions:

```typescript
export interface AntigravityExport {
  instructions: string;            // GEMINI.md content (same as gemini adapter)
  settings: Record<string, unknown>; // .gemini/settings.json (adds antigravity key)
  brainFiles: Array<{ name: string; content: string }>; // .gemini/antigravity/brain/*.md
  skills: Array<{ name: string; content: string }>;     // .agent/skills/*/SKILL.md
}
```

**`buildSettings` changes vs gemini.ts:**
- After building the base settings object (copy logic from gemini.ts `buildSettings`),
  add an `antigravity` namespace key:
  ```json
  {
    "antigravity": {
      "brain": ".gemini/antigravity/brain",
      "skillsDir": ".agent/skills",
      "memoryMode": "persistent"
    }
  }
  ```

**New `buildBrainFiles` function:**
- Read `memory/runtime/*.md` and `memory/MEMORY.md` from the agent directory.
- Each file becomes a separate brain artifact:
  ```typescript
  function buildBrainFiles(agentDir: string): Array<{ name: string; content: string }> {
    const files: Array<{ name: string; content: string }> = [];
    // Load memory/MEMORY.md → brain artifact "agent-memory.md"
    // Load memory/runtime/dailylog.md → brain artifact "dailylog.md"
    // Load memory/runtime/context.md → brain artifact "context.md"
    // Load memory/runtime/key-decisions.md → brain artifact "key-decisions.md"
    return files;
  }
  ```

**New `collectSkillFiles` function:**
- Same as `collectSkills` in openclaw.ts but returns `{ name, content }` pairs for
  `.agent/skills/<name>/SKILL.md`.

**`exportToAntigravityString`:**
- Format: print GEMINI.md section, then settings.json section, then each brain file as
  `# === .gemini/antigravity/brain/<name> ===`, then each skill as
  `# === .agent/skills/<name>/SKILL.md ===`.

#### `src/runners/antigravity.ts`

Model after `src/runners/gemini.ts` with these differences in the workspace setup:

```
workspaceDir/
  GEMINI.md                            ← same as gemini runner
  .gemini/
    settings.json                      ← same as gemini runner, with antigravity key
    antigravity/
      brain/
        agent-memory.md                ← from memory/MEMORY.md
        dailylog.md                    ← from memory/runtime/dailylog.md
        context.md                     ← from memory/runtime/context.md
  .agent/
    skills/
      <skill-name>/
        SKILL.md                       ← skill pass-through
```

After writing the workspace, launch `gemini` (the Gemini CLI binary, which Antigravity
extends) the same way as `runWithGemini`. The brain files are picked up automatically
by the Antigravity layer at runtime.

Add a post-run step: after the `spawnSync` call, **read back** any modified brain files
from `.gemini/antigravity/brain/` and merge them into the source agent's `memory/runtime/`
directory (so learned context is persisted back to the gitagent repo):

```typescript
function syncBrainBack(workspaceDir: string, agentDir: string): void {
  const brainDir = join(workspaceDir, '.gemini', 'antigravity', 'brain');
  if (!existsSync(brainDir)) return;
  const runtimeDir = join(agentDir, 'memory', 'runtime');
  mkdirSync(runtimeDir, { recursive: true });
  for (const file of readdirSync(brainDir)) {
    const src  = join(brainDir, file);
    const dest = join(runtimeDir, file);
    copyFileSync(src, dest);
  }
}
```

### Register the New Adapter

**`src/adapters/index.ts`** — add:
```typescript
export { exportToAntigravityString, exportToAntigravity } from './antigravity.js';
```

**`src/commands/export.ts`** — in the `switch`:
```typescript
case 'antigravity':
  result = exportToAntigravityString(dir);
  break;
```
Also update the `--format` description string and the `default` error message.

**`src/commands/run.ts`** — add import and case:
```typescript
import { runWithAntigravity } from '../runners/antigravity.js';
// ...
case 'antigravity':
  runWithAntigravity(agentDir, manifest, { prompt: options.prompt });
  break;
```
Update the adapter list in the `--adapter` description and the `default` error message.

---

## Change 3 — Shared Memory Between Antigravity, OpenClaw, and Others

### Goal
When multiple adapters are run against the same agent, they should read from and write
back to a single shared memory store — the agent's own `memory/` directory in the
gitagent repo. This is the "git-native memory" principle.

### Design

The source of truth is `memory/` in the agent directory (git-versioned). Each adapter
adapter maps it to its own format on the way in (export) and syncs it back on the way out
(post-run). This is already partially present in the OpenClaw runner — make it consistent.

#### New utility: `src/utils/memory-sync.ts`

```typescript
/**
 * Export: gitagent memory/ → adapter-specific memory directory.
 * Import: adapter-specific memory directory → gitagent memory/.
 */

export interface MemoryAdapter {
  /** Read from gitagent memory/ and write to adapter memory location */
  export(agentDir: string, targetDir: string): void;
  /** Read from adapter memory location and write back to gitagent memory/ */
  sync(sourceDir: string, agentDir: string): void;
}

export const antigravityMemory: MemoryAdapter = {
  export(agentDir, workspaceDir) {
    // Copy memory/MEMORY.md + memory/runtime/*.md
    // → workspaceDir/.gemini/antigravity/brain/
  },
  sync(workspaceDir, agentDir) {
    // Copy workspaceDir/.gemini/antigravity/brain/*.md
    // → agentDir/memory/runtime/ (new/changed files only)
  },
};

export const openclawMemory: MemoryAdapter = {
  export(agentDir, workspaceDir) {
    // Copy memory/ → workspaceDir/memory/ (already done in openclaw runner)
  },
  sync(workspaceDir, agentDir) {
    // Copy workspaceDir/memory/*.md → agentDir/memory/ (new/changed files only)
  },
};

// Add more adapters (claude-code → CLAUDE.md inline, gemini CLI → .gemini/brain/, etc.)
```

#### Use `memory-sync.ts` in runners

- `src/runners/antigravity.ts` — call `antigravityMemory.export()` before spawn,
  `antigravityMemory.sync()` after spawn.
- `src/runners/openclaw.ts` — call `openclawMemory.export()` before spawn,
  `openclawMemory.sync()` after spawn (add the missing sync-back step).

#### New CLI command: `gitagent memory`

Add `src/commands/memory.ts` with subcommands:

```
gitagent memory status         # show memory/runtime/ file list and sizes
gitagent memory sync --from antigravity --workspace <path>
                               # pull brain files back into memory/
gitagent memory sync --to antigravity --workspace <path>
                               # push memory/ into brain files
gitagent memory clear          # clear memory/runtime/ (with confirmation prompt)
```

Register in `src/index.ts` alongside the other commands.

---

## Change 4 — Documentation Updates

### `docs/adapters/antigravity.md`

Create a new doc modeled after `docs/adapters/gemini.md` covering:
- Field mapping table (gitagent → Antigravity)
- Brain directory structure
- Skills directory structure
- Shared memory model
- Usage examples (`gitagent export -f antigravity`, `gitagent run -a antigravity`)
- Limitations (no native sub-agent support, MCP server manual setup)

### `README.md`

- Add `antigravity` to the adapter table under "Adapters"
- Add Nix/devenv installation instructions under a new "Installation" section
- Add a "Shared Memory" section explaining the `memory/` source-of-truth model

### `examples/antigravity-agent/`

Create a minimal example:
```
examples/antigravity-agent/
  agent.yaml        # name: antigravity-example, model: gemini-2.0-flash
  SOUL.md           # identity
  RULES.md          # constraints
  memory/
    MEMORY.md       # seed memory
    runtime/
      context.md    # example context artifact
  skills/
    web-search/
      SKILL.md
```

---

## Implementation Order

1. Read all referenced source files carefully before writing any code.
2. **Step 1**: Create `flake.nix`, `devenv.nix`, `shell.nix`. Update `.gitignore` and `README.md`.
3. **Step 2**: Create `src/utils/memory-sync.ts` with the `MemoryAdapter` interface and
   `antigravityMemory` + `openclawMemory` implementations.
4. **Step 3**: Create `src/adapters/antigravity.ts` using `src/adapters/gemini.ts` as base,
   adding `brainFiles` and `skills` to the export interface.
5. **Step 4**: Create `src/runners/antigravity.ts` using `src/runners/gemini.ts` as base,
   wiring in memory-sync export/sync calls.
6. **Step 5**: Register adapter and runner in `src/adapters/index.ts`,
   `src/commands/export.ts`, `src/commands/run.ts`.
7. **Step 6**: Create `src/commands/memory.ts` and register in `src/index.ts`.
8. **Step 7**: Update `src/runners/openclaw.ts` to use `openclawMemory.sync()` post-run.
9. **Step 8**: Create `docs/adapters/antigravity.md` and `examples/antigravity-agent/`.
10. **Step 9**: Run `npm run build` and fix any TypeScript errors.
11. **Step 10**: Update `README.md` adapter table and installation section.

---

## Constraints & Style Notes

- All new TypeScript files must use ESM (`import`/`export`), no CommonJS.
- Follow the existing pattern: adapters export a typed interface + two functions
  (`exportToX(dir)` → typed object, `exportToXString(dir)` → string for CLI output).
- Runners follow: `runWithX(agentDir, manifest, options)` → void.
- No new runtime dependencies — use only `node:fs`, `node:path`, `node:os`,
  `node:child_process`, `node:crypto` (already used) and existing deps (`js-yaml`, `chalk`).
- For the Nix flake, keep the `npmDepsHash` as `pkgs.lib.fakeHash` with a clear comment —
  the human running the build will replace it after the first `nix build` attempt.
- The Antigravity adapter should degrade gracefully when `memory/` doesn't exist
  (no error, just skip brain file generation).
