# Git workspace changes

A read-only Git changes view in the right Sidebar, powered by local `git` only. No `gh` or `glab` is required.

## Use

1. Open the right Sidebar guide and choose **Git changes**.
2. If the session workspace is inside a Git repository, that repository is shown; otherwise nested repositories up to 3 levels deep are scanned (up to 64 repositories).
3. Changes are shown as a repository → folder → file tree with IntelliJ IDEA file status colors applied to both filenames and status letters: `?` untracked `#993300` / `#d1675a`, `A` added `#0a7700` / `#629755`, `M`/`R` modified `#0032a0` / `#6897bb`, `D` deleted `#616161` / `#6c6c6c`, `!` conflict `#ff0000` / `#d5756c` (Light / Darcula).
4. Use **Filter folders** to multi-select directories and show only changes within them; with none selected, everything is shown.
5. Click a file to expand its diff. Binary files are detected, and non-UTF-8 text such as GBK/GB18030 is decoded and labeled. Use **Refresh** to reread status.
6. The **IDEA / VS** toolbar button switches between IntelliJ's `FILESTATUS_*` colors (filename and status letter both colored) and VS Code's official `gitDecoration.*` colors (filename colored, muted status letter); the choice is saved locally.

## Scope and limits

- Read-only: no staging, committing, discarding, or pushing. Every Git command runs through `execFile` with an argument array, never a shell.
- Local workspace only: remote execution hosts and repository data upload are not supported.
- Diffs are capped at 512 KiB and untracked file reads at 256 KiB; larger output is truncated.
- Status is refreshed manually; filesystem watching is not included in this version.
