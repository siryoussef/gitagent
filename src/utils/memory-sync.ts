import * as fs from 'node:fs';
import * as path from 'node:path';

export interface MemoryAdapter {
  /** Copy agent memory/ → adapter-specific location */
  export(agentDir: string, targetDir: string): void;
  /** Copy adapter-specific location → agent memory/ (changed files only) */
  sync(sourceDir: string, agentDir: string): void;
}

/**
 * Antigravity Memory Adapter
 * 
 * Maps between gitagent memory/ and Antigravity's brain/ structure.
 */
export const antigravityMemory: MemoryAdapter = {
  export(agentDir, targetDir) {
    const memoryDir = path.join(agentDir, 'memory');
    const agentMemoryDir = path.join(targetDir, 'agent', 'memory');

    if (!fs.existsSync(agentMemoryDir)) {
      fs.mkdirSync(agentMemoryDir, { recursive: true });
    }

    // 1. memory/MEMORY.md -> agent/memory/context.md
    const memoryMd = path.join(memoryDir, 'MEMORY.md');
    if (fs.existsSync(memoryMd)) {
      fs.copyFileSync(memoryMd, path.join(agentMemoryDir, 'context.md'));
    }

    // 2. memory/runtime/*.md -> agent/memory/*.md
    const runtimeDir = path.join(memoryDir, 'runtime');
    if (fs.existsSync(runtimeDir)) {
      const files = fs.readdirSync(runtimeDir);
      for (const file of files) {
        if (file.endsWith('.md')) {
          fs.copyFileSync(
            path.join(runtimeDir, file),
            path.join(agentMemoryDir, file)
          );
        }
      }
    }
  },

  sync(sourceDir, agentDir) {
    const agentMemoryDir = path.join(sourceDir, 'agent', 'memory');
    const runtimeDir = path.join(agentDir, 'memory', 'runtime');

    if (!fs.existsSync(agentMemoryDir)) return;
    if (!fs.existsSync(runtimeDir)) {
      fs.mkdirSync(runtimeDir, { recursive: true });
    }

    const files = fs.readdirSync(agentMemoryDir);
    for (const file of files) {
      if (file.endsWith('.md') && file !== 'context.md') {
        const sourcePath = path.join(agentMemoryDir, file);
        const targetPath = path.join(runtimeDir, file);
        fs.copyFileSync(sourcePath, targetPath);
      }
    }
  }
};

/**
 * OpenClaw Memory Adapter
 * 
 * Maps memory/ between agent and workspace.
 */
export const openclawMemory: MemoryAdapter = {
  export(agentDir, targetDir) {
    const sourceMemory = path.join(agentDir, 'memory');
    const targetMemory = path.join(targetDir, 'memory');

    if (!fs.existsSync(sourceMemory)) return;

    if (!fs.existsSync(targetMemory)) {
      fs.mkdirSync(targetMemory, { recursive: true });
    }

    // Recursive copy of memory/**
    copyRecursiveSync(sourceMemory, targetMemory);
  },

  sync(sourceDir, agentDir) {
    const sourceMemory = path.join(sourceDir, 'memory');
    const targetMemory = path.join(agentDir, 'memory');

    if (!fs.existsSync(sourceMemory)) return;

    if (!fs.existsSync(targetMemory)) {
      fs.mkdirSync(targetMemory, { recursive: true });
    }

    const files = fs.readdirSync(sourceMemory);
    for (const file of files) {
      if (file.endsWith('.md')) {
        fs.copyFileSync(
          path.join(sourceMemory, file),
          path.join(targetMemory, file)
        );
      }
    }
  }
};

function copyRecursiveSync(src: string, dest: string) {
  const exists = fs.existsSync(src);
  const stats = exists && fs.statSync(src);
  const isDirectory = exists && stats && stats.isDirectory();
  if (isDirectory) {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest);
    }
    fs.readdirSync(src).forEach((childItemName: string) => {
      copyRecursiveSync(path.join(src, childItemName), path.join(dest, childItemName));
    });
  } else {
    fs.copyFileSync(src, dest);
  }
}
