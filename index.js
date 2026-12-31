/**
 * Host half of dsh-git-workspace.
 * Exposes read-only Git status and diff over exact Connection Fetch routes.
 * Every command runs local `git` through execFile with an explicit argument array;
 * no shell, no gh/glab, no writes to the repository.
 */
import { execFile } from 'node:child_process'
import { promises as fs } from 'node:fs'
import path from 'node:path'

export const inject = ['connection']

const STATUS_PATH = '/api/dsh-git-workspace/status'
const DIFF_PATH = '/api/dsh-git-workspace/diff'
const MAX_REPO_DEPTH = 3
const MAX_REPOS = 64
const MAX_DIFF_BYTES = 512 * 1024
const MAX_FILE_BYTES = 256 * 1024

function runGit(args, cwd) {
  return new Promise((resolve, reject) => {
    execFile('git', ['-c', 'core.quotePath=false', ...args], {
      cwd,
      timeout: 10000,
      maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' },
    }, (error, stdout, stderr) => {
      if (error) {
        const err = new Error(String(stderr || '').trim() || error.message)
        err.code = 'git-error'
        reject(err)
      } else {
        resolve(stdout)
      }
    })
  })
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

function isInside(root, target) {
  const rel = path.relative(root, target)
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

/** Heuristic binary check: NUL byte in the first 8 KiB. */
function isBinary(buf) {
  return buf.subarray(0, 8000).includes(0)
}

/** Strict UTF-8, then GB18030 (covers GBK/GB2312), then lossy UTF-8. */
function decodeStrict(buf) {
  for (const encoding of ['utf-8', 'gb18030']) {
    try {
      const text = new TextDecoder(encoding, { fatal: true }).decode(buf)
      return { text, encoding: encoding.toUpperCase() }
    } catch {}
  }
  return undefined
}

/** Decode at most maxBytes without splitting a multi-byte character. */
function decodeBounded(buf, maxBytes) {
  const truncated = buf.length > maxBytes
  let slice = truncated ? buf.subarray(0, maxBytes) : buf
  if (slice.length >= 3 && slice[0] === 0xef && slice[1] === 0xbb && slice[2] === 0xbf) {
    slice = slice.subarray(3)
  }
  for (let trim = 0; trim <= 4; trim++) {
    const decoded = decodeStrict(slice)
    if (decoded) return { ...decoded, truncated }
    if (slice.length === 0) break
    slice = slice.subarray(0, slice.length - 1)
  }
  return { text: new TextDecoder('utf-8').decode(slice), encoding: 'UTF-8 (lossy)', truncated }
}

/** Resolve the session's authorized local workspace root. */
async function resolveRoot(ctx, sessionId) {
  if (!sessionId || typeof sessionId !== 'string') return undefined
  try {
    const files = ctx.get('workspaceFiles')
    if (files?.scopeOf) {
      const scope = await files.scopeOf(sessionId)
      const local = scope?.roots?.find(r => r.host?.kind === 'local')
      if (typeof local?.rootDir === 'string') return local.rootDir
    }
  } catch {}
  try {
    const persistence = ctx.get('sessionPersistence')
    if (persistence?.stat) {
      const stat = await persistence.stat(sessionId)
      if (typeof stat?.header?.cwd === 'string') return stat.header.cwd
    }
  } catch {}
  try {
    const live = ctx.get('sessions')?.get(sessionId)
    const root = ctx.get('sandboxPolicy')?.resolve({ session: live })?.workspaceRoot
    if (typeof root === 'string') return root
  } catch {}
  return undefined
}

/** If root is inside a repo, return that repo; otherwise find nested repos up to MAX_REPO_DEPTH. */
async function discoverRepos(root) {
  const results = []
  const seen = new Set()
  const realRoot = await fs.realpath(root).catch(() => path.resolve(root))
  const add = async (dir) => {
    const real = await fs.realpath(dir).catch(() => path.resolve(dir))
    if (!seen.has(real) && isInside(realRoot, real)) {
      seen.add(real)
      results.push(real)
    }
  }
  try {
    const top = path.resolve((await runGit(['rev-parse', '--show-toplevel'], root)).trim())
    if (top) {
      const real = await fs.realpath(top).catch(() => top)
      seen.add(real)
      results.push(real)
      return results
    }
  } catch {}
  async function walk(dir, depth) {
    if (results.length >= MAX_REPOS) return
    let entries
    try { entries = await fs.readdir(dir, { withFileTypes: true }) } catch { return }
    if (entries.some(e => e.name === '.git')) {
      await add(dir)
      return
    }
    if (depth >= MAX_REPO_DEPTH) return
    for (const entry of entries) {
      if (results.length >= MAX_REPOS) break
      if (!entry.isDirectory()) continue
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue
      await walk(path.join(dir, entry.name), depth + 1)
    }
  }
  await walk(root, 0)
  return results
}

/** Parse `git status --porcelain=v1 -uall -z` (rename records are `XY new\0old\0`). */
function parsePorcelain(out) {
  const parts = out.split('\0')
  const changes = []
  for (let i = 0; i < parts.length - 1;) {
    const rec = parts[i++]
    if (!rec) continue
    const x = rec[0]
    const y = rec[1]
    const file = rec.slice(3)
    let oldPath
    if (x === 'R' || x === 'C' || y === 'R' || y === 'C') oldPath = parts[i++]
    if (!file) continue
    const untracked = x === '?' && y === '?'
    const conflicted = x === 'U' || y === 'U' || (x === 'D' && y === 'D') || (x === 'A' && y === 'A')
    changes.push({
      path: file,
      oldPath,
      x,
      y,
      untracked,
      conflicted,
      staged: !untracked && !conflicted && x !== ' ' && x !== '?',
      unstaged: !untracked && !conflicted && y !== ' ' && y !== '?',
    })
  }
  return changes
}

async function repoStatus(repo, root) {
  try {
    const [porcelain, branch] = await Promise.all([
      runGit(['status', '--porcelain=v1', '-uall', '-z'], repo),
      runGit(['branch', '--show-current'], repo).catch(() => ''),
    ])
    return {
      repo,
      name: path.basename(repo),
      rel: path.relative(root, repo) || '.',
      branch: branch.trim() || '(detached)',
      changes: parsePorcelain(porcelain),
    }
  } catch (error) {
    return {
      repo,
      name: path.basename(repo),
      rel: path.relative(root, repo) || '.',
      branch: '(unknown)',
      changes: [],
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

async function statusResponse(ctx, url) {
  const root = await resolveRoot(ctx, url.searchParams.get('sessionId'))
  if (!root) return json({ error: 'Unable to resolve the session workspace root.' }, 400)
  const repos = await discoverRepos(root)
  const states = await Promise.all(repos.map(repo => repoStatus(repo, root)))
  const dirty = states.filter(s => s.changes.length > 0 || s.error)
  const clean = states.filter(s => s.changes.length === 0 && !s.error)
  dirty.sort((a, b) => b.changes.length - a.changes.length)
  return json({
    root,
    repoCount: states.length,
    cleanRepos: clean.length,
    cleanNames: clean.map(s => s.rel),
    truncated: repos.length >= MAX_REPOS,
    repos: dirty,
  })
}

async function diffResponse(ctx, url) {
  const root = await resolveRoot(ctx, url.searchParams.get('sessionId'))
  if (!root) return json({ error: 'Unable to resolve the session workspace root.' }, 400)
  const repo = url.searchParams.get('repo')
  const file = url.searchParams.get('path')
  const stage = url.searchParams.get('stage') || 'unstaged'
  if (!repo || !file || path.isAbsolute(file)) return json({ error: 'Missing repo or path.' }, 400)
  const realRoot = await fs.realpath(root).catch(() => path.resolve(root))
  const absRepo = await fs.realpath(path.resolve(repo)).catch(() => path.resolve(repo))
  const absFile = path.resolve(absRepo, file)
  const allowedRoot = isInside(realRoot, absRepo) ? realRoot : absRepo
  if (!isInside(allowedRoot, absRepo) || !isInside(absRepo, absFile)) {
    return json({ error: 'Path outside the session workspace.' }, 403)
  }
  const repos = await discoverRepos(root)
  if (!repos.includes(absRepo)) return json({ error: 'Repository not in this workspace.' }, 403)
  if (stage === 'untracked') {
    try {
      const buf = await fs.readFile(absFile)
      if (isBinary(buf)) return json({ text: '', binary: true, truncated: false, encoding: null })
      const decoded = decodeBounded(buf, MAX_FILE_BYTES)
      const lines = decoded.text.replace(/\r\n/g, '\n').split('\n')
      if (lines[lines.length - 1] === '') lines.pop()
      const text = `--- /dev/null\n+++ b/${file}\n` + lines.map(l => `+${l}`).join('\n')
      return json({ text, binary: false, encoding: decoded.encoding, truncated: decoded.truncated || lines.length > 2000 })
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : String(error) }, 400)
    }
  }
  const args = stage === 'staged' ? ['diff', '--cached', '--', file] : ['diff', '--', file]
  try {
    const out = Buffer.from(await runGit(args, absRepo))
    if (isBinary(out)) return json({ text: '', binary: true, truncated: false, encoding: null })
    const decoded = decodeBounded(out, MAX_DIFF_BYTES)
    return json({ text: decoded.text, binary: false, encoding: decoded.encoding, truncated: decoded.truncated })
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : String(error) }, 400)
  }
}

/** Register the read-only status and diff Fetch routes on Connection. */
export function apply(ctx) {
  const connection = ctx.connection
  ctx.effect(() => connection.fetch.register({
    path: STATUS_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: request => statusResponse(ctx, new URL(request.url)),
  }), 'dsh-git-workspace: status route')
  ctx.effect(() => connection.fetch.register({
    path: DIFF_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: request => diffResponse(ctx, new URL(request.url)),
  }), 'dsh-git-workspace: diff route')
}
