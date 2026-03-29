# Antigravity Adapter

The Antigravity adapter allows running gitagents using the **Antigravity CLI** (`antigravity chat`) with full support for agent intelligence, skills, and knowledge.

## How it works

The Antigravity adapter transforms a gitagent into a standard Antigravity agent structure:
1.  **Instructions**: The core agent identity is exported to `agent/instructions.md`.
2.  **Knowledge**: Reference documents from `knowledge/` are exported to `agent/knowledge/`.
3.  **Skills**: Modular skills from `skills/` are exported to `agent/skills/`.
4.  **Shared Memory**: Persistent and runtime memory is synchronized with `agent/memory/`.

## Shared Memory Mapping

| gitagent location | Antigravity location |
|---|---|
| `memory/MEMORY.md` | `agent/memory/context.md` |
| `memory/runtime/*.md` | `agent/memory/*.md` |
| `knowledge/*.md` | `agent/knowledge/*.md` (read-only) |
| `skills/*/SKILL.md` | `agent/skills/*.md` (read-only) |

After execution, changed files in `agent/memory/` are synchronized back to the agent's `memory/runtime/` directory.

## Usage

### Running

```bash
gitagent run -d . -a antigravity -p "Process the latest research"
```

This command:
1.  Creates a temporary workspace.
2.  Prepares the `agent/` structure.
3.  Exports your current `memory/` to `agent/memory/`.
4.  Launches `antigravity chat -m agent`.
5.  Syncs back `agent/memory/` changes to your agent repo.

### Shared Memory Management

You can manage the agent's shared memory directly via the CLI:

```bash
# List current runtime memory files
gitagent memory status

# Clear runtime memory
gitagent memory clear
```
