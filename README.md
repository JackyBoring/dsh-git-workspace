# dsh-git-workspace

A read-only Git changes panel for [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) 0.4.x. It shows changes across the session workspace and its nested Git repositories in the right Sidebar, using only local `git` — no `gh` or `glab` required.

## Features

- **Nested repositories**: if the session workspace is not a Git repository itself, scans nested repositories up to 3 levels deep (up to 64 repos).
- **Folder tree**: compact `repository → folder → file` tree, collapsible folders, file-type icons.
- **Multi-select folder filter**: pick any folders to show only their changes; collapsible filter panel.
- **IDEA / VS themes**: switch between IntelliJ IDEA `FILESTATUS_*` colors and VS Code `gitDecoration.*` colors; choice saved locally.
- **Diff**: unified diff on click, binary detection, GBK/GB18030 and UTF-8 decoding with encoding label.
- **Read-only**: every Git command runs through `execFile` with an argument array, never a shell; no staging, committing, discarding, or pushing; no external requests.

## Install

In DSH, open **Plugins → Add plugin** and enter:

```text
github:JackyBoring/dsh-git-workspace
```

Or from the command line:

```sh
dsh plugin --profile desktop add github:JackyBoring/dsh-git-workspace
# use --profile web for the web profile
```

Then enable `dsh-git-workspace` in **Plugins**, and open **Git changes** from the right Sidebar guide.

## Requirements

- DeepSeek Harness `^0.4.0-rc.2`
- `git` on `PATH`

## Limitations

- Local workspace only; remote execution hosts are not supported.
- Diffs are capped at 512 KiB and untracked file reads at 256 KiB; larger output is truncated.
- Status refreshes manually via the Refresh button.

## License

MIT
