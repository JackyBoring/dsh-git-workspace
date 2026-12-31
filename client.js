/** Browser half of dsh-git-workspace: read-only Git changes tree with folder filters and IDEA/VS themes. */
window.__ModuleLoader__.load({
  id: 'dsh-git-workspace',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useState, useCallback, useMemo } = React

    const ID = 'dsh-git-workspace'
    const KIND = 'dsh-git-workspace'
    const NS = 'dshGitWorkspace'
    const THEME_KEY = 'dsh-git-workspace-theme'
    const DICT = {
      zh: {
        'type.label': 'Git 变更',
        'guide.title': 'Git 变更',
        'guide.description': '按文件夹查看工作区所有 Git 仓库的改动与 diff',
        'header.summary': '{repos} 个仓库有改动 · {files} 个文件',
        'header.clean': '另有 {count} 个干净仓库',
        'header.truncated': '扫描上限 3 层 / 64 个仓库，显示可能不完整',
        'action.refresh': '刷新',
        'action.refreshing': '刷新中…',
        'action.refreshed': '已更新',
        'action.refreshFailed': '刷新失败',
        'action.filter': '筛选文件夹',
        'filter.active': '已筛选 {count} 个文件夹',
        'action.selectAll': '全选',
        'action.clear': '清空',
        'action.done': '完成',
        'action.collapse': '收起',
        'action.theme': '主题：{name}',
        'filter.hint': '不选时显示全部；可多选文件夹',
        'filter.selected': '已选 {count} 个文件夹',
        'filter.empty': '当前没有可筛选的文件夹',
        'state.loading': '正在读取 Git 状态…',
        'state.error': '读取失败：{message}',
        'state.empty': '当前工作区没有发现 Git 变更',
        'state.noSession': '当前会话没有工作区',
        'state.diffLoading': '正在读取 diff…',
        'state.diffError': '无法读取 diff：{message}',
        'state.noDiff': '该文件没有可显示的差异',
        'state.binary': '二进制文件，无法显示文本 diff',
        'state.encoding': '按 {encoding} 解码显示',
        'state.conflict': '冲突文件暂不支持常规 diff',
        'state.diffTruncated': 'diff 已截断（上限 512 KiB）',
        'stage.staged': '已暂存',
        'stage.unstaged': '未暂存',
        'stage.untracked': '未跟踪',
        'legend.add': '新增',
        'legend.mod': '修改',
        'legend.del': '删除',
        'legend.rename': '重命名',
      },
      en: {
        'type.label': 'Git changes',
        'guide.title': 'Git changes',
        'guide.description': 'Browse workspace changes and diffs by folder',
        'header.summary': '{repos} repositories · {files} files changed',
        'header.clean': '{count} clean repositories',
        'header.truncated': 'Scan limited to depth 3 / 64 repositories',
        'action.refresh': 'Refresh',
        'action.refreshing': 'Refreshing…',
        'action.refreshed': 'Updated',
        'action.refreshFailed': 'Failed',
        'action.filter': 'Filter folders',
        'filter.active': '{count} folders active',
        'action.selectAll': 'Select all',
        'action.clear': 'Clear',
        'action.done': 'Done',
        'action.collapse': 'Collapse',
        'action.theme': 'Theme: {name}',
        'filter.hint': 'None selected shows all; multiple folders supported',
        'filter.selected': '{count} folders selected',
        'filter.empty': 'No folders to filter',
        'state.loading': 'Reading Git status…',
        'state.error': 'Failed to read status: {message}',
        'state.empty': 'No Git changes found in this workspace',
        'state.noSession': 'No workspace for this session',
        'state.diffLoading': 'Loading diff…',
        'state.diffError': 'Failed to load diff: {message}',
        'state.noDiff': 'No differences to display',
        'state.binary': 'Binary file: text diff unavailable',
        'state.encoding': 'Decoded as {encoding}',
        'state.conflict': 'Regular diff is unavailable for conflicted files',
        'state.diffTruncated': 'Diff truncated (512 KiB limit)',
        'stage.staged': 'Staged',
        'stage.unstaged': 'Unstaged',
        'stage.untracked': 'Untracked',
        'legend.add': 'Added',
        'legend.mod': 'Modified',
        'legend.del': 'Deleted',
        'legend.rename': 'Renamed',
      },
    }

    const fmt = (text, params) => String(text).replace(/\{(\w+)\}/g, (_, k) => String(params?.[k] ?? ''))

    const LABEL = 'var(--dsw-alias-label-primary, inherit)'
    const MUTED = 'var(--dsw-alias-label-secondary, color-mix(in srgb, currentColor 62%, transparent))'
    const SURFACE = 'var(--dsw-alias-bg-layer-1, color-mix(in srgb, currentColor 4%, transparent))'
    const BORDER = 'var(--dsw-alias-border-l3, color-mix(in srgb, currentColor 14%, transparent))'
    const HOVER = 'var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, currentColor 7%, transparent))'
    const SELECTED = 'var(--dsw-alias-appearance-selected-fill, ' + HOVER + ')'
    const GOOD = 'var(--dsw-alias-state-success-primary, #2da44e)'
    const BAD = 'var(--dsw-alias-state-error-primary, #cf222e)'
    const ACCENT = '#2e86d0'
    const FOLDER = '#4a8bd6'

    // IDEA colors are exact FILESTATUS_* values from IntelliJ's DefaultColorSchemesManager.xml,
    // mapped via GitIndexStatusUtilKt.getFileStatus(char): ? -> UNKNOWN, A -> ADDED,
    // M/C/R/T -> MODIFIED, D -> DELETED, U -> MERGED_WITH_CONFLICTS.
    // VS colors are the exact gitDecoration.* defaults from microsoft/vscode/extensions/git/package.json.
    // VS Code colors only the filename; the right-hand status letter is muted description text.
    const THEMES = {
      idea: {
        label: 'IDEA',
        colors: {
          untracked: 'var(--dsw-git-idea-unknown)',
          add: 'var(--dsw-git-idea-added)',
          mod: 'var(--dsw-git-idea-modified)',
          rename: 'var(--dsw-git-idea-modified)',
          del: 'var(--dsw-git-idea-deleted)',
          conflict: 'var(--dsw-git-idea-conflict)',
          none: MUTED,
        },
        badgeColor: null,
        untrackedCode: '?',
        badge: 'text', rowTint: false, rowStripe: false, dividers: false,
        legend: false, toolBorder: false, iconByStatus: false, folderFill: true, padding: 3,
      },
      vs: {
        label: 'VS',
        colors: {
          untracked: 'var(--dsw-git-vs-untracked)',
          add: 'var(--dsw-git-vs-added)',
          mod: 'var(--dsw-git-vs-modified)',
          rename: 'var(--dsw-git-vs-renamed)',
          del: 'var(--dsw-git-vs-deleted)',
          conflict: 'var(--dsw-git-vs-conflict)',
          none: MUTED,
        },
        badgeColor: MUTED,
        untrackedCode: 'U',
        badge: 'text', rowTint: false, rowStripe: false, dividers: false,
        legend: false, toolBorder: false, iconByStatus: false, folderFill: false, padding: 3,
      },
    }
    const toneBgOf = (cfg, tone) => 'color-mix(in srgb, ' + cfg.colors[tone] + ' 12%, transparent)'

    const EXTS = {
      image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico', 'bmp', 'psd', 'fig'],
      sheet: ['xlsx', 'xls', 'csv', 'numbers', 'tsv'],
      doc: ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'key', 'rtf'],
      archive: ['zip', 'gz', 'tar', '7z', 'rar', 'bz2'],
      code: ['js', 'jsx', 'mjs', 'cjs', 'ts', 'tsx', 'py', 'java', 'go', 'rs', 'c', 'cc', 'cpp', 'h', 'hpp', 'cs', 'rb', 'php', 'swift', 'kt', 'sh', 'bash', 'sql', 'vue', 'html', 'htm', 'css', 'scss', 'less', 'dockerfile', 'gradle'],
      config: ['json', 'yml', 'yaml', 'toml', 'ini', 'properties', 'xml', 'env'],
      markdown: ['md', 'mdx', 'markdown'],
      text: ['txt', 'log', 'diff', 'patch'],
    }

    function categoryOf(name) {
      const ext = name.split('.').pop().toLowerCase()
      for (const [kind, list] of Object.entries(EXTS)) if (list.includes(ext)) return kind
      return 'file'
    }

    function FileIcon({ name, isDir, expanded, tone, cfg }) {
      const kind = isDir ? 'folder' : categoryOf(name)
      const color = isDir ? FOLDER
        : cfg.iconByStatus && tone ? cfg.colors[tone]
          : kind === 'image' || kind === 'archive' ? '#d99a2b'
            : kind === 'sheet' ? '#3f9e5a'
              : kind === 'code' ? '#4a8bd6'
                : kind === 'config' ? '#9b7bd0'
                  : kind === 'markdown' ? '#4a8bd6'
                    : kind === 'doc' ? '#c95a5a' : MUTED
      const p = (tag, attrs) => h(tag, Object.assign({ fill: 'none', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', strokeLinejoin: 'round' }, attrs))
      let shape
      if (kind === 'folder') {
        shape = [h('path', { d: expanded ? 'M2 6.5A1.5 1.5 0 0 1 3.5 5H6.7l1.3 1.5h4.5A1.5 1.5 0 0 1 14 8v4.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 12.5Z' : 'M2 5.5A1.5 1.5 0 0 1 3.5 4H7l1.5 1.5h4A1.5 1.5 0 0 1 14 7v5.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 12.5Z', fill: cfg.folderFill ? 'currentColor' : 'none' })]
      } else if (kind === 'image') {
        shape = [p('rect', { x: 2, y: 3, width: 12, height: 10, rx: 1.5 }), p('circle', { cx: 5.5, cy: 6.2, r: 1 }), p('path', { d: 'M2.5 11.5 6 8.5l2.5 2 2-2 3 3' })]
      } else if (kind === 'sheet') {
        shape = [p('rect', { x: 2.5, y: 2.5, width: 11, height: 11, rx: 1.5 }), p('path', { d: 'M2.5 6.5h11M2.5 10h11M6.5 2.5v11M10 2.5v11' })]
      } else if (kind === 'doc') {
        shape = [p('path', { d: 'M4 2.5h5l3.5 3.5v7.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1Z' }), p('path', { d: 'M9 2.5V6h3.5M5 9h6M5 11.5h4' })]
      } else if (kind === 'archive') {
        shape = [p('rect', { x: 2.5, y: 2.5, width: 11, height: 11, rx: 1.5 }), p('path', { d: 'M8 2.5v11M6 6h1M6 8h1M6 10h1' })]
      } else if (kind === 'code') {
        shape = [p('path', { d: 'M5.5 5 2.5 8l3 3M10.5 5l3 3-3 3M9 3.5 7 12.5' })]
      } else if (kind === 'config') {
        shape = [p('path', { d: 'M5.5 3C3.8 3 4 5.5 3 6c1 0.5 0.8 3 2.5 3M10.5 3c1.7 0 1.5 2.5 2.5 3-1 0.5-0.8 3-2.5 3' }), p('path', { d: 'M6 12h4' })]
      } else if (kind === 'markdown') {
        shape = [p('rect', { x: 2, y: 3, width: 12, height: 10, rx: 1.5 }), p('path', { d: 'M4 10V6l2 2 2-2v4M10.5 6v4M9.5 9l1 1 1-1' })]
      } else if (kind === 'text') {
        shape = [p('path', { d: 'M3.5 4h9M3.5 7h9M3.5 10h9M3.5 13h5' })]
      } else {
        shape = [p('path', { d: 'M4 2.5h5l3 3v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1Z' }), p('path', { d: 'M9 2.5V5.5h3' })]
      }
      return h('svg', {
        viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true,
        style: { color, flex: 'none', display: 'block' },
      }, shape)
    }

    function Badge({ label, color, solid }) {
      return h('span', {
        style: {
          fontSize: 11, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontWeight: solid ? 700 : 400,
          color: solid ? '#161616' : color,
          background: solid ? color : 'transparent',
          border: solid ? 'none' : '1px solid ' + BORDER,
          borderRadius: solid ? 4 : 5,
          padding: solid ? '1px 5px' : '0 4px',
          flex: 'none', lineHeight: 1.5, minWidth: solid ? 18 : undefined, textAlign: solid ? 'center' : undefined,
        },
      }, label)
    }

    function ThemeIcon({ theme }) {
      return h('svg', { viewBox: '0 0 16 16', width: 13, height: 13, 'aria-hidden': true, style: { color: ACCENT, flex: 'none' } },
        h('path', { d: 'M5.5 3 2.5 8l3 5M10.5 3l3 5-3 5', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function FilterIcon({ active }) {
      return h('svg', { viewBox: '0 0 16 16', width: 13, height: 13, 'aria-hidden': true, style: { color: active ? ACCENT : 'currentColor', flex: 'none' } },
        h('path', { d: 'M2 3.5h12L9.5 8.5v4l-3 1.5V8.5Z', fill: active ? 'currentColor' : 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinejoin: 'round' }))
    }

    function RefreshIcon({ spinning, state }) {
      return h('svg', { className: spinning ? 'dsh-git-ws-spin' : '', viewBox: '0 0 16 16', width: 13, height: 13, 'aria-hidden': true,
        style: { color: state === 'error' ? BAD : state === 'ok' ? GOOD : 'currentColor', flex: 'none' } },
        h('path', { d: 'M13 8a5 5 0 1 1-1.5-3.5M13 2.5V5h-2.5', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    /** Map git status letters to an operation badge and semantic color. */
    function statusOf(c, cfg) {
      if (c.untracked) return { code: cfg.untrackedCode, tone: 'untracked', title: 'Untracked' }
      if (c.conflicted) return { code: '!', tone: 'conflict', title: 'Conflicted' }
      const op = c.y !== ' ' && c.y !== '?' ? c.y : c.x
      if (op === '?') return { code: cfg.untrackedCode, tone: 'untracked', title: 'Untracked' }
      if (op === 'U') return { code: '!', tone: 'conflict', title: 'Conflicted' }
      if (op === 'A') return { code: 'A', tone: 'add', title: 'A / Added' }
      if (op === 'D') return { code: 'D', tone: 'del', title: 'D / Deleted' }
      if (op === 'R' || op === 'C') return { code: 'R', tone: 'rename', title: 'R / Renamed' }
      if (op === 'M' || op === 'T') return { code: 'M', tone: 'mod', title: 'M / Modified' }
      return { code: op || 'M', tone: 'mod', title: 'Modified' }
    }

    function Note({ children, tone }) {
      return h('div', { role: 'status', 'aria-live': 'polite',
        style: { padding: '8px 12px', fontSize: 12, color: tone === 'error' ? BAD : MUTED } }, children)
    }

    function DiffBlock({ text, truncated, loading, error, conflict, binary, encoding, t }) {
      if (conflict) return h(Note, null, t('state.conflict'))
      if (binary) return h(Note, null, t('state.binary'))
      if (loading) return h(Note, null, t('state.diffLoading'))
      if (error) return h(Note, { tone: 'error' }, fmt(t('state.diffError'), { message: error }))
      if (!text) return h(Note, null, t('state.noDiff'))
      const rows = text.replace(/\r\n/g, '\n').split('\n')
      if (rows[rows.length - 1] === '') rows.pop()
      return h('div', {
        tabIndex: 0,
        style: { borderTop: '1px solid ' + BORDER, background: SURFACE, maxHeight: 380, overflow: 'auto' },
      },
        encoding && encoding !== 'UTF-8' && h(Note, null, fmt(t('state.encoding'), { encoding })),
        rows.map((line, i) => {
          const tone = line.startsWith('+++') || line.startsWith('---') || line.startsWith('@@') ? MUTED
            : line.startsWith('+') ? GOOD
              : line.startsWith('-') ? BAD : LABEL
          return h('div', {
            key: i,
            style: {
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: 11, lineHeight: 1.55, whiteSpace: 'pre', padding: '0 12px', color: tone,
              userSelect: 'text',
            },
          }, line)
        }),
        truncated && h(Note, null, t('state.diffTruncated')))
    }

    /** Build a compact directory tree: single-child directory chains are merged. */
    function buildTree(changes) {
      const root = { dirs: new Map(), files: [] }
      for (const c of changes) {
        const parts = c.path.split('/')
        let node = root
        for (let i = 0; i < parts.length - 1; i++) {
          const seg = parts[i]
          let dir = node.dirs.get(seg)
          if (!dir) {
            dir = { name: seg, full: parts.slice(0, i + 1).join('/'), dirs: new Map(), files: [] }
            node.dirs.set(seg, dir)
          }
          node = dir
        }
        node.files.push(Object.assign({}, c, { name: parts[parts.length - 1] }))
      }
      function countOf(node) {
        let n = node.files.length
        for (const d of node.dirs.values()) n += countOf(d)
        node.count = n
        return n
      }
      countOf(root)
      function childrenOf(node) {
        const items = []
        for (const dir of node.dirs.values()) {
          let cur = dir
          let label = dir.name
          while (cur.files.length === 0 && cur.dirs.size === 1) {
            const only = cur.dirs.values().next().value
            cur = only
            label += '/' + only.name
          }
          items.push({ type: 'dir', key: 'dir:' + cur.full, label, full: cur.full, count: cur.count, node: cur })
        }
        for (const f of node.files) items.push(Object.assign({ type: 'file', key: 'file:' + f.path }, f))
        items.sort((a, b) => {
          if (a.type !== b.type) return a.type === 'dir' ? -1 : 1
          return (a.label || a.name).localeCompare(b.label || b.name)
        })
        return items
      }
      return { root, childrenOf }
    }

    function folderOptionsOf(repos) {
      const options = []
      for (const repo of repos) {
        const { root, childrenOf } = buildTree(repo.changes)
        function walk(node) {
          for (const item of childrenOf(node)) {
            if (item.type === 'dir') {
              options.push({ key: repo.repo + '\0' + item.full, repo: repo.repo, repoName: repo.name, full: item.full, count: item.count })
              walk(item.node)
            }
          }
        }
        walk(root)
      }
      return options.sort((a, b) => a.repoName.localeCompare(b.repoName) || a.full.localeCompare(b.full))
    }

    function loadTheme() {
      try { return localStorage.getItem(THEME_KEY) === 'vs' ? 'vs' : 'idea' } catch { return 'idea' }
    }

    function Body({ sessionId, t = k => k }) {
      const [data, setData] = useState(null)
      const [loading, setLoading] = useState(true)
      const [error, setError] = useState(null)
      const [tick, setTick] = useState(0)
      const [selected, setSelected] = useState(null)
      const [diff, setDiff] = useState({ loading: false, text: '', truncated: false, binary: false, encoding: null, error: null })
      const [filterOpen, setFilterOpen] = useState(false)
      const [folderFilter, setFolderFilter] = useState([])
      const [collapsed, setCollapsed] = useState({})
      const [refreshing, setRefreshing] = useState(false)
      const [flash, setFlash] = useState(null)
      const [theme, setTheme] = useState(loadTheme)
      const cfg = THEMES[theme]

      const toggleTheme = useCallback(() => {
        setTheme(prev => {
          const next = prev === 'idea' ? 'vs' : 'idea'
          try { localStorage.setItem(THEME_KEY, next) } catch {}
          return next
        })
      }, [])
      const refresh = useCallback(() => { setRefreshing(true); setFlash(null); setTick(n => n + 1) }, [])

      useEffect(() => {
        if (!sessionId) { setLoading(false); return }
        let alive = true
        setLoading(true)
        fetch('/api/dsh-git-workspace/status?sessionId=' + encodeURIComponent(sessionId))
          .then(async res => {
            const body = await res.json().catch(() => ({}))
            if (!res.ok) throw new Error(body.error || res.statusText)
            return body
          })
          .then(body => { if (!alive) return; setData(body); setError(null); setFlash('ok') })
          .catch(e => { if (alive) { setError(String(e?.message || e)); setFlash('error') } })
          .finally(() => { if (alive) { setLoading(false); setRefreshing(false) } })
        return () => { alive = false }
      }, [sessionId, tick])

      useEffect(() => {
        if (!flash) return
        const timer = setTimeout(() => setFlash(null), 1600)
        return () => clearTimeout(timer)
      }, [flash])

      useEffect(() => {
        if (!sessionId || !selected) { setDiff({ loading: false, text: '', truncated: false, binary: false, encoding: null, error: null }); return }
        let alive = true
        setDiff({ loading: true, text: '', truncated: false, binary: false, encoding: null, error: null })
        if (selected.conflicted) { setDiff({ loading: false, text: '', truncated: false, binary: false, encoding: null, error: null }); return }
        const q = new URLSearchParams({ sessionId, repo: selected.repo, path: selected.path, stage: selected.stage })
        fetch('/api/dsh-git-workspace/diff?' + q.toString())
          .then(async res => {
            const body = await res.json().catch(() => ({}))
            if (!res.ok) throw new Error(body.error || res.statusText)
            return body
          })
          .then(body => { if (alive) setDiff({ loading: false, text: body.text || '', truncated: !!body.truncated, binary: !!body.binary, encoding: body.encoding || null, error: null }) })
          .catch(e => { if (alive) setDiff({ loading: false, text: '', truncated: false, binary: false, encoding: null, error: String(e?.message || e) }) })
        return () => { alive = false }
      }, [sessionId, selected, tick])

      const folderOptions = useMemo(() => data ? folderOptionsOf(data.repos) : [], [data])
      const visibleRepos = useMemo(() => {
        if (!data) return []
        if (folderFilter.length === 0) return data.repos
        return data.repos.map(repo => {
          const dirs = folderFilter.filter(k => k.startsWith(repo.repo + '\0')).map(k => k.slice(repo.repo.length + 1))
          if (dirs.length === 0) return Object.assign({}, repo, { changes: [] })
          const changes = repo.changes.filter(c => dirs.some(dir => c.path === dir || c.path.startsWith(dir + '/')))
          return Object.assign({}, repo, { changes })
        }).filter(repo => repo.changes.length > 0)
      }, [data, folderFilter])

      const toggleFolder = useCallback(key => {
        setFolderFilter(prev => prev.includes(key) ? prev.filter(k => k !== key) : prev.concat(key))
      }, [])
      const toggleCollapse = useCallback(key => {
        setCollapsed(prev => Object.assign({}, prev, { [key]: !prev[key] }))
      }, [])

      function renderNodes(repo, node, childrenOf, depth) {
        return childrenOf(node).map(item => {
          const indent = { paddingLeft: 12 + depth * 14, paddingRight: 12 }
          const rowStyle = { display: 'flex', alignItems: 'center', gap: 6, width: '100%',
            textAlign: 'left', paddingTop: cfg.padding, paddingBottom: cfg.padding,
            border: 0, borderBottom: cfg.dividers ? '1px solid ' + BORDER : 'none',
            cursor: 'pointer', color: LABEL, fontSize: 12 }
          if (item.type === 'dir') {
            const key = repo.repo + '\0' + item.key
            const isCollapsed = !!collapsed[key]
            return h('div', { key },
              h('button', {
                type: 'button', className: 'dsh-git-ws-row', 'aria-expanded': !isCollapsed, onClick: () => toggleCollapse(key),
                style: Object.assign({}, rowStyle, { background: 'transparent' }, indent),
              },
                h('span', { style: { color: MUTED, width: 10, flex: 'none', fontSize: 10 } }, isCollapsed ? '▸' : '▾'),
                h(FileIcon, { name: item.label, isDir: true, expanded: !isCollapsed, cfg }),
                h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0, fontWeight: cfg.badge === 'text' ? 500 : 400 }, title: item.full }, item.label),
                cfg.badge === 'solid'
                  ? h(Badge, { label: String(item.count), color: MUTED, solid: false })
                  : h('span', { style: { color: MUTED, fontSize: 10, flex: 'none' } }, String(item.count)),
              ),
              !isCollapsed && renderNodes(repo, item.node, childrenOf, depth + 1))
          }
          const key = repo.repo + '\0' + item.path
          const stage = item.untracked ? 'untracked'
            : item.conflicted ? 'unstaged'
              : item.x !== ' ' && item.x !== '?' && (item.y === ' ' || item.y === '?') ? 'staged' : 'unstaged'
          const isSelected = selected && selected.key === key && selected.stage === stage
          const status = statusOf(item, cfg)
          const color = cfg.colors[status.tone]
          const select = () => setSelected(isSelected ? null : { key, repo: repo.repo, path: item.path, stage, conflicted: item.conflicted })
          const bg = isSelected ? SELECTED : cfg.rowTint ? toneBgOf(cfg, status.tone) : 'transparent'
          const fileStyle = Object.assign({}, rowStyle, {
            background: bg,
            borderLeft: cfg.rowStripe ? '3px solid ' + color : 'none',
          }, indent)
          return h('div', { key },
            h('button', {
              type: 'button', className: 'dsh-git-ws-row', 'aria-expanded': !!isSelected, onClick: select,
              style: fileStyle,
            },
              h('span', { style: { width: 10, flex: 'none' } }),
              h(FileIcon, { name: item.name, tone: status.tone, cfg }),
              cfg.badge === 'solid' && h(Badge, { label: status.code, color, solid: true }),
              h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0, color }, title: item.path }, item.name),
              cfg.badge === 'text' && h('span', { title: status.title, style: { fontSize: 11, fontWeight: 600, color: cfg.badgeColor || color,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', flex: 'none', minWidth: 11, textAlign: 'right' } }, status.code),
              (item.staged || item.unstaged) && (cfg.badge === 'solid'
                ? h(Badge, { label: item.staged && item.unstaged ? t('stage.staged') + '+' + t('stage.unstaged') : item.staged ? t('stage.staged') : t('stage.unstaged'), color: MUTED, solid: false })
                : h('span', { style: { color: MUTED, fontSize: 10, flex: 'none' } },
                  item.staged && item.unstaged ? t('stage.staged') + '+' + t('stage.unstaged') : item.staged ? t('stage.staged') : t('stage.unstaged'))),
            ),
            isSelected && h(DiffBlock, {
              text: diff.text, truncated: diff.truncated, loading: diff.loading,
              error: diff.error, conflict: item.conflicted, binary: diff.binary, encoding: diff.encoding, t,
            }))
        })
      }

      const filterPanel = filterOpen && h('div', {
        style: { borderBottom: '1px solid ' + BORDER, flex: 'none' },
      },
        h('div', { style: { padding: '8px 12px 4px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 } },
          h('span', { style: { fontSize: 11, color: MUTED } }, folderFilter.length > 0 ? fmt(t('filter.selected'), { count: folderFilter.length }) : t('filter.hint')),
          h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 8, flex: 'none' } },
            h('button', { type: 'button', onClick: () => setFolderFilter(folderOptions.map(o => o.key)), style: { border: 0, background: 'transparent', color: LABEL, fontSize: 11, cursor: 'pointer' } }, t('action.selectAll')),
            h('button', { type: 'button', onClick: () => setFolderFilter([]), style: { border: 0, background: 'transparent', color: LABEL, fontSize: 11, cursor: 'pointer' } }, t('action.clear')),
            h('button', { type: 'button', onClick: () => setFilterOpen(false), title: t('action.collapse'), 'aria-label': t('action.collapse'),
              style: { border: 0, background: 'transparent', color: MUTED, fontSize: 13, lineHeight: 1, cursor: 'pointer', padding: '0 2px' } }, '×'),
          ),
        ),
        h('div', { style: { maxHeight: 200, overflow: 'auto', padding: '2px 12px 6px' } },
          folderOptions.length === 0 ? h('div', { style: { fontSize: 11, color: MUTED } }, t('filter.empty'))
            : folderOptions.map(opt => h('label', {
              key: opt.key,
              style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: LABEL, padding: '3px 0', cursor: 'pointer', minWidth: 0 },
            },
              h('input', { type: 'checkbox', checked: folderFilter.includes(opt.key), onChange: () => toggleFolder(opt.key) }),
              h('span', { style: { color: MUTED, flex: 'none' } }, opt.repoName + ':'),
              h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0 }, title: opt.full }, opt.full),
              h(Badge, { label: String(opt.count), color: MUTED, solid: false }),
            ))),
        h('div', { style: { padding: '6px 12px 8px', display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid ' + BORDER } },
          h('button', { type: 'button', onClick: () => setFilterOpen(false),
            style: { border: 0, background: toneBgOf(cfg, 'rename'), color: ACCENT, borderRadius: 4, padding: '3px 10px', fontSize: 11, fontWeight: 600, cursor: 'pointer' } }, t('action.done')),
        ),
      )

      const toolStyle = { display: 'inline-flex', alignItems: 'center', gap: 4,
        border: cfg.toolBorder ? '1px solid ' + BORDER : 0, borderRadius: cfg.toolBorder ? 6 : 4,
        padding: '4px 6px', fontSize: 11, cursor: 'pointer' }
      const header = h('div', {
        style: { padding: '10px 12px', borderBottom: '1px solid ' + BORDER, flex: 'none' },
      },
        h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minWidth: 0 } },
          h('div', { style: { minWidth: 0, fontSize: 12, color: LABEL } },
            h('div', { style: { fontWeight: 600 } }, t('type.label')),
            data && h('div', { style: { color: MUTED, fontSize: 11, marginTop: 2 } },
              fmt(t('header.summary'), {
                repos: visibleRepos.length,
                files: visibleRepos.reduce((n, r) => n + r.changes.length, 0),
              })),
            folderFilter.length > 0 && h('div', { style: { color: ACCENT, fontSize: 11, marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 } },
              fmt(t('filter.active'), { count: folderFilter.length }),
              h('button', { type: 'button', onClick: () => setFolderFilter([]), title: t('action.clear'),
                style: { border: 0, background: 'transparent', color: MUTED, fontSize: 11, cursor: 'pointer', padding: 0, textDecoration: 'underline' } }, t('action.clear'))),
          ),
          h('div', { style: { display: 'flex', gap: 2, flex: 'none' } },
            h('button', {
              type: 'button', className: 'dsh-git-ws-tool', onClick: toggleTheme,
              title: fmt(t('action.theme'), { name: cfg.label }), 'aria-label': fmt(t('action.theme'), { name: cfg.label }),
              style: Object.assign({}, toolStyle, { background: 'transparent', color: ACCENT }),
            }, h(ThemeIcon, { theme }), cfg.label),
            h('button', {
              type: 'button', className: 'dsh-git-ws-tool', onClick: () => setFilterOpen(v => !v),
              'aria-expanded': !!filterOpen, title: filterOpen ? t('action.collapse') : t('action.filter'),
              style: Object.assign({}, toolStyle, {
                background: filterOpen ? toneBgOf(cfg, 'rename') : 'transparent',
                color: filterOpen || folderFilter.length ? ACCENT : LABEL }),
            },
              h(FilterIcon, { active: !!filterOpen || folderFilter.length > 0 }), t('action.filter'),
              folderFilter.length > 0 && h('span', { style: { color: ACCENT, fontWeight: 700, fontSize: 10 } }, '(' + folderFilter.length + ')')),
            h('button', {
              type: 'button', className: 'dsh-git-ws-tool', onClick: refresh, disabled: refreshing,
              title: t('action.refresh'), 'aria-label': t('action.refresh'), 'aria-busy': !!refreshing,
              style: Object.assign({}, toolStyle, {
                background: flash === 'ok' ? toneBgOf(cfg, 'add') : flash === 'error' ? toneBgOf(cfg, 'del') : 'transparent',
                color: flash === 'error' ? BAD : flash === 'ok' ? GOOD : LABEL,
                opacity: refreshing ? 0.7 : 1, cursor: refreshing ? 'default' : 'pointer' }),
            },
              h(RefreshIcon, { spinning: refreshing, state: flash }),
              refreshing ? t('action.refreshing') : flash === 'ok' ? t('action.refreshed') : flash === 'error' ? t('action.refreshFailed') : t('action.refresh')),
          ),
        ),
        cfg.legend && h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6, fontSize: 10, color: MUTED } },
          [['A', 'legend.add', 'add'], ['M', 'legend.mod', 'mod'], ['D', 'legend.del', 'del'], ['R', 'legend.rename', 'rename']].map(([code, key, tone]) =>
            h('span', { key, style: { display: 'inline-flex', alignItems: 'center', gap: 3 } },
              h(Badge, { label: code, color: cfg.colors[tone], solid: true }), t(key)))),
        filterPanel
      )

      let content
      if (!sessionId) content = h(Note, null, t('state.noSession'))
      else if (loading && !data) content = h(Note, null, t('state.loading'))
      else if (error) content = h(Note, { tone: 'error' }, fmt(t('state.error'), { message: error }))
      else if (!data || visibleRepos.length === 0) content = h(Note, null, t('state.empty'))
      else {
        const blocks = []
        for (const repo of visibleRepos) {
          const tree = buildTree(repo.changes)
          blocks.push(h('div', {
            key: 'repo:' + repo.repo,
            style: { padding: '6px 12px 4px', borderTop: '1px solid ' + BORDER, background: SURFACE, fontSize: 11, color: MUTED, minWidth: 0 },
          },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: LABEL, fontSize: 12 } },
              h(FileIcon, { name: repo.name, isDir: true, expanded: true, cfg }),
              repo.name),
            h('div', { style: { marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, repo.rel + ' · ' + repo.branch),
            repo.error && h('div', { style: { color: BAD } }, repo.error),
          ))
          blocks.push.apply(blocks, renderNodes(repo, tree.root, tree.childrenOf, 0))
        }
        if (data.cleanRepos > 0 || data.truncated) {
          blocks.push(h(Note, null,
            [data.cleanRepos > 0 ? fmt(t('header.clean'), { count: data.cleanRepos }) : '',
              data.truncated ? t('header.truncated') : ''].filter(Boolean).join(' · ')))
        }
        content = h('div', { style: { flex: 1, overflow: 'auto', minHeight: 0 } }, blocks)
      }

      return h('div', { className: 'dsh-git-ws-' + theme, style: { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, fontSize: 12, color: LABEL } },
        h('style', null,
          '.dsh-git-ws-idea{--dsw-git-idea-added:#0a7700;--dsw-git-idea-modified:#0032a0;--dsw-git-idea-deleted:#616161;--dsw-git-idea-unknown:#993300;--dsw-git-idea-conflict:#ff0000}'
          + 'body[data-ds-dark-theme] .dsh-git-ws-idea{--dsw-git-idea-added:#629755;--dsw-git-idea-modified:#6897bb;--dsw-git-idea-deleted:#6c6c6c;--dsw-git-idea-unknown:#d1675a;--dsw-git-idea-conflict:#d5756c}'
          + '.dsh-git-ws-vs{--dsw-git-vs-added:#587c0c;--dsw-git-vs-modified:#895503;--dsw-git-vs-deleted:#ad0707;--dsw-git-vs-renamed:#007100;--dsw-git-vs-untracked:#007100;--dsw-git-vs-conflict:#ad0707}'
          + 'body[data-ds-dark-theme] .dsh-git-ws-vs{--dsw-git-vs-added:#81b88b;--dsw-git-vs-modified:#E2C08D;--dsw-git-vs-deleted:#c74e39;--dsw-git-vs-renamed:#73C991;--dsw-git-vs-untracked:#73C991;--dsw-git-vs-conflict:#e4676b}'
          + '@keyframes dsh-git-ws-spin{to{transform:rotate(360deg)}}.dsh-git-ws-spin{animation:dsh-git-ws-spin .8s linear infinite}'
          + '.dsh-git-ws-idea .dsh-git-ws-row:hover,.dsh-git-ws-idea .dsh-git-ws-tool:hover,.dsh-git-ws-vs .dsh-git-ws-tool:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05))}'),
        header, content)
    }

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs', 'sidebarRight'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh: DICT.zh, en: DICT.en }), 'dsh-git-workspace: locale')
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: ID,
          kind: KIND,
          priority: 'extension',
          title: () => t('type.label'),
          guide: [{
            id: 'changes',
            order: 20,
            title: () => t('guide.title'),
            description: () => t('guide.description'),
          }],
        }), 'dsh-git-workspace: tab type')
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab', key: ID, locale: NS,
        }, Body)), 'dsh-git-workspace: tab body')
      },
    }
  },
})
