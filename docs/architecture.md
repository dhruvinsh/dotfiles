# Dotfiles Architecture Reference

Companion to [`../CLAUDE.md`](../CLAUDE.md). Detail-level map of the repo for when a
task needs specifics. Paths below are relative to the **source root `home/`** unless
noted.

## Repo root (meta only)

| Path | Purpose |
|------|---------|
| `.chezmoiroot` | Points chezmoi at `home/` as the source dir |
| `.chezmoiversion` | Minimum chezmoi version (2.62.4) |
| `README.md` | Per-OS bootstrap (`chezmoi init dhruvinsh --apply`) |
| `Installation.md` | Arch base-system install walkthrough |
| `.pre-commit-config.yaml` | prek hooks: gitleaks, shellcheck, shfmt, chezmoi template check |
| `.github/workflows/lint.yml` | shellcheck + shfmt (triggers on push to `main` and on PRs) |
| `scripts/shellcheck.bash`, `scripts/shfmt.bash` | Lint entrypoints used by CI |
| `scripts/chezmoi-template-check.bash` | Renders `*.tmpl` to catch template errors (hook) |
| `scripts/arch-install.bash` | Base Arch install from the live ISO (btrfs, GRUB, chainloads other OSes) — see `Installation.md` |
| `scripts/capture-machine-info.bash` | Run on the old OS first: records hostname/MAC/Wi-Fi/disks for the reinstall |
| `.claude/agents/{doc-sync,chezmoi-reviewer}.md` | Project subagents (see CLAUDE.md) |
| `color_match.py`, `templater.py` | Local color/template helper utilities |
| `.stylua.toml`, `.cbfmt.toml`, `.editorconfig` | Formatter configs |

## Install pipeline (`home/.chezmoiscripts/`)

Scripts run in stage order: `before_` (before file apply) then `after_`, each sorted by
the numeric prefix. `run_once_` runs a single time; `run_onchange_` re-runs when the
script's content changes.

### Cross-OS — `non-windows/`
- `run_once_before_decrypt-private-key.sh.tmpl` — bootstrap age key
- `run_onchange_before_10_cleanup.sh.tmpl` — remove stale tool installs
- `run_onchange_after_85_earlyoom.sh.tmpl` — earlyoom on Arch/Ubuntu/Fedora (not WSL/macOS), args via a systemd drop-in, so runaway processes are killed before swap thrash
- `run_onchange_after_86_install-rust.sh.tmpl` — rustup
- `run_onchange_after_87_terminfo-undercurl.sh` — compiles `~/.terminfo` xterm-256color + `Smulx`/`Setulc` (undercurl in Neovim under tmux)
- `run_onchange_after_88_install-fonts.sh.tmpl` — Nerd Fonts
- `run_onchange_after_90_install-mise.sh.tmpl` — mise + all managed tools
- `run_onchange_after_91_install-ai.sh.tmpl` — AI CLIs
- `run_onchange_after_91_zsh-completions.sh.tmpl` — generated zsh completions in `~/.zsh/completions` for mise-managed tools (`_mise _atuin _starship _just _gh`, `_t`; `_acli` only if acli still has `completion zsh`, dropped in 1.3.x), then drops `~/.zcompdump`
- `run_onchange_after_94_tmux-plugin-pins.sh.tmpl` — re-clones TPM plugins pinned as `owner/repo#tag` in `~/.tmux.conf` when the checkout doesn't match (TPM never moves an installed plugin to a new pin)
- `run_onchange_after_95_gh-config.sh` — `gh config set git_protocol ssh` + `telemetry disabled` (gh owns its `config.yml`)
- `run_onchange_after_96_bat-cache.sh.tmpl` — `bat cache --build` so bat sees the `custom-bat` theme; re-runs when the theme source or `bat --version` changes (a cache from another bat version breaks bat and delta) (skips if bat is absent)

### `arch/`
- `before_10-cleanup`, `before_11_install-arch-packages`, `before_12_install-arch-extra`,
  `before_13_install-arch-nvidia`
- `after_81_install-arch-geolocation`, `after_82_install-arch-docker`,
  `after_82_install-arch-eol-packages`, `after_83_install-arch-sddm-theme`, `after_88_install-fonts`,
  `after_92_wallpaper-depth` (`wallpaper-depth --prepare`: uv env + models at apply time; its
  content tracks the script hash, nvidia mode and `lookPath "uv"`, since `arch/` sorts before
  `non-windows/90_install-mise` and a fresh machine has no uv yet)
- `run_once_after_bluetooth-setup`, `run_once_after_networking-setup`, `run_once_after_sddm-pam` — one-time system setup

### `ubuntu/`
- `before_10_cleanup`, `before_11_install-ubuntu-packages`, `before_13_install-docker`
- `after_82_install-misc`, `after_88_install-go`, `after_89_install-tmux`,
  `after_90_wsl-ssh`, `after_91_install-rclone`
- `desktop/after_61_install-ubuntu-desktop-packages`,
  `desktop/after_62_install-ubuntu-desktop-emacs` (installs the Emacs .deb from the `dhruvinsh/emacs-builds` releases)

### `fedora/`
- `before_11_install-fedora-packages`, `before_13_install-docker`
- `desktop/before_12_install-fedora-desktop-packages`,
  `desktop/before_13_install-fedora-coding-packages`

### `darwin/`
- `before_decrypt-private-key`, `before_10_cleanup`, `before_11_install-brew-packages`

### `windows/` (PowerShell)
- `before_decrypt-private-key`, `before_10_cleanup`, `before_11_install-windows-packages`
  (scoop), `after_81_env-setup`, `after_82_install-other-packages`, `after_83_install-fonts`

## Templates (`home/.chezmoitemplates/`)

- `colors/*.jsonc.tmpl` — palette definitions per scheme; parsed in `.chezmoi.toml.tmpl`
  into `.colorScheme.*` and re-injected into GUI/desktop configs (rofi, waybar, hypr, …)
  and the terminal themes.
- **Terminal colour convention:** CLI configs (starship, zsh-syntax-highlighting,
  zsh-autosuggestions, `LS_COLORS`, fzf, bat, delta, lazygit, tmux) use the terminal's 16
  ANSI slots, never hex, so they follow whatever theme the terminal shows through light/dark
  (also over ssh). The terminal themes (`herdr/theme.json.tmpl`, `ghostty/theme.conf.tmpl`,
  Windows Terminal) carry the palette: bright yellow/blue/magenta = peach/lavender/mauve, and
  black (slot 0) = surface1 in both variants, the one subtle background that works in both
  modes. btop is the exception: hex-only themes, so it keeps the fixed `.colorScheme` palette
  and paints its own background (`theme_background = true`).
- `ghostty/theme.conf.tmpl`, `herdr/theme.json.tmpl` — light/dark terminal themes from the
  scheme's palette file (called with `name` + `variant`); ghostty and Herdr switch between
  them with the system appearance.
- `gtk-colors.css` — shared GTK `@define-color` palette from `.colorScheme`, included by
  the waybar, swaync, swayosd, and wlogout `style.css.tmpl` files.
- `encryption/{jira,geoclue}` — age-encrypted secret blobs; used via `| decrypt`.
- `llm/{keys.json.tmpl, extra-openai-models.yaml.tmpl, default_model.txt, litellm-key}` —
  Simon Willison `llm` CLI config.
- `sddm/{Main.qml, theme.conf}` — custom "lumen" SDDM theme sources (`theme.conf` themed
  from `.colorScheme`); embedded via `includeTemplate` by arch `after_83_install-arch-sddm-theme`,
  which installs to `/usr/share/sddm/themes/lumen` + writes `/etc/sddm.conf.d/10-theme.conf`
  (re-runs on palette/theme/wallpaper change).
- `scripts/{download_helpers.sh, service_helpers.sh, gpu_helpers.sh}` — shared script functions.
- `gtk-theme`, `icon-theme` — theme-name partials: `adw-gtk3` / `adw-gtk3-dark` and
  `Flat-Remix-<flatRemixColor>-<Light|Dark>`. Mode is an optional `.mode` (pass via
  `merge (dict "mode" "light") .`), else `colorScheme.variant`. Used by gtk-2.0/3.0, qt6ct,
  rofi, dunst, and `theme-mode`.
- `nvidia-mode` — template-time NVIDIA detection: `display` | `compute` | `none`.
- `python`, `mixture`, `hex2rgb` — helper snippets (e.g. python version resolution).
- `lazygit.yml.tmpl` — themed config fragment (ANSI colour names).
- `keepassxc/modify-ini.sh` — body of both `modify_keepassxc.ini.tmpl` scripts (Linux
  `~/.config/keepassxc/`, macOS `~/Library/Application Support/keepassxc/`). POSIX awk (BSD awk on
  macOS) pins `Browser/Enabled=true`, `Browser/AlwaysAllowAccess=false`, `FdoSecrets/Enabled=false`
  (gnome-keyring stays the Secret Service provider) and the tray keys; the rest of KeePassXC's
  self-rewritten ini passes through.

## Externals (`home/.chezmoiexternals/`)

- `neovim.toml.tmpl` — nvim config as `git-repo` from `dhruvinsh/nvim` (+ `vnvim`
  archive variant, + neovide AppImage on non-Arch Linux desktop).
- `cli.toml.tmpl` — release binaries (eza, fzf, lazygit, zoxide, …) into `.local/bin`
  on non-Arch Linux. Uses `gitHubLatestReleaseAssetURL`.
- `terminal.toml.tmpl`, `zsh.toml.tmpl` — terminal + zsh plugin externals.

## Conditional ignores (`home/.chezmoiignore.tmpl`)

Excludes by platform: Windows drops non-windows scripts/`.local`/zsh files/`.config/btop`/`.config/fzf`; non-Windows
drops `AppData`/`Documents`; non-Linux drops fontconfig/wallpaper/bash; non-macOS drops
`Library`/darwin; non-Arch drops arch scripts + `hypr`, `uwsm`, `swaync`, `swayosd`,
`waybar`, `wlogout`, `yay`, `Thunar`, `quickshell`, and
`.local/bin/{__wlogout.sh,waybar-updates.sh,theme-mode,wallpaper-depth}`;
KeePassXC files (`.config/keepassxc`, `.local/bin/kxc`, macOS `Library/Application
Support/keepassxc`) only kept on Arch or
macOS work machines (`not .personalmachine`);
`networkmanager-dmenu` only kept on Arch or Ubuntu desktop; non-Ubuntu/non-Fedora drop their
script dirs; `.local/share/**` only kept on Ubuntu desktop. Per-machine:
`.config/teams-for-linux` dropped unless `lookPath "teams-for-linux"` finds it.

## Managed app configs (`home/private_dot_config/`)

- **Shell/mux:** zsh (primary; lives outside `.config` — loader `dot_zshrc` +
  `private_dot_zsh/{exact_rc.d,exact_functions}`), bash, fish (`config.fish.tmpl` + `functions/`), tmux
- **Terminals:** ghostty (kitty, wezterm, alacritty removed); Windows Terminal on Windows (no ghostty build)
- **Wayland/WM:** hypr (Hyprland, Lua; `hyprland.lua.tmpl`, plus hyprlock, hypridle, hyprpaper),
  uwsm, quickshell (Arch: depth-effect wallpaper — wallpaper → clock → foreground cutout, clock
  coloured from the wallpaper — and the SUPER+W picker via `qs ipc call picker toggle <monitor>`,
  where the clock can be dragged per wallpaper; no `Quickshell.Hyprland` import, which keeps qs
  idle at ~0% CPU; started by `hypr/execs.lua.tmpl` when
  `/usr/bin/qs` exists, else hyprpaper), sway, i3; bars: waybar, polybar;
  notifications/OSD: swaync, swayosd; rofi, dunst,
  picom, wlogout, networkmanager-dmenu
- **Prompt/history/nav:** starship, atuin, zoxide
- **Git:** git (`config.tmpl`: modern defaults — zdiff3, autoSetupRemote, rebase
  autoStash/updateRefs/autoSquash, rerere, difftastic aliases `dft`/`dl`/`ds`; `delta.tmpl`;
  `ignore`), lazygit, gh (script 95)
- **Files/CLI:** bat (cache rebuilt by script 96), fd, btop (`modify_btop.conf` — sh+awk pins
  only `color_theme` + `theme_background`, rest of btop's self-rewritten file passes through),
  fzf (`fzfrc.tmpl` options/theme, read via `FZF_DEFAULT_OPTS_FILE` from zsh `50-tools` and fish
  `config.fish.tmpl`), eza (aliases only, in `60-aliases`/bash/fish/PowerShell; no
  config dir), tealdeer, yazi (`y` cd-on-quit wrapper only; no config dir)
- **Dev:** mise, io.datasette.llm, vectorcode
- **System:** pacman, yay (Lua `init.lua` + `policy.lua` + `hooks/`; state in
  `~/.local/state/yay`), gtk-2.0/3.0 (3.0 omits `gtk-application-prefer-dark-theme` on Arch so
  `theme-mode` can switch GTK3 apps), `dot_Xresources`
- **Secrets (work machines only):** KeePassXC (Arch `14_install-arch-work`, macOS cask gated on
  `not .personalmachine`; vault `.kdbx` synced by Syncthing, not in
  the repo). `modify_keepassxc.ini.tmpl` per OS (see `.chezmoitemplates/keepassxc/`). Browser add-ons are
  linked by hand (KeePassXC → Browser Integration). Hyprland autostarts
  `keepassxc --minimized`. `~/.local/bin/kxc` (KeePassXC's `op`/`bw`; guide for humans and agents in
  `kxc --help`): `kxc URL` prints one entry field, `kxc run VAR=URL… -- CMD` puts secrets only in
  that command's env. Reads from the unlocked app through `git-credential-keepassxc` (mise
  `cargo:`, Arch/macOS work machines, source-built). The age-encrypted jira/litellm blobs still exist.
- **GUI apps:** Thunar (Arch; custom actions in `uca.xml.tmpl`), teams-for-linux
  (`modify_private_config.json` — jq sets only
  `appearance.followSystemTheme=true`, rest of the app's config untouched)

## Key file index

- `home/.chezmoi.toml.tmpl` — data/prompts/age/github/diff config
- `home/.chezmoiremove` — targets removed on apply (old `.local/bin/wallpaper-manager.sh`,
  kitty/wezterm configs, `semver` + `_semver`, `.config/direnv/direnvrc`)
- `home/private_dot_config/mise/config.toml.tmpl` — the ~70-tool manifest
- `home/dot_zshenv` — sets `skip_global_compinit=1` (Ubuntu's `/etc/zsh/zshrc` would
  otherwise run its own compinit and clobber `~/.zcompdump`) + sources rustup's `~/.cargo/env`
- `home/dot_zshrc` — thin non-templated loader: autoloads `~/.zsh/functions/*`, sources
  `~/.zsh/rc.d/*.zsh` in numeric order
- `home/private_dot_zsh/exact_rc.d/` — zsh config snippets `10-env` … `90-syntax-highlighting`
  (sourced last, after everything that creates ZLE widgets); key bindings in `20-options`,
  completion zstyles in `30-completion`; tool init (mise, fzf, zoxide, starship, atuin) and
  the yazi `y` wrapper in `50-tools.zsh.tmpl`; jira secret decrypt in
  `private_70-secrets.zsh.tmpl` (0600)
- `home/private_dot_zsh/exact_functions/` — autoloaded zsh functions (`csv`, `llm`, `f`, `t`,
  `cuda_switch.tmpl` — renders empty, so absent, on non-NVIDIA); fish mirrors these in
  `private_dot_config/fish/functions/*.fish`
- `home/private_dot_config/git/config.tmpl` — git identity (email templated by machine)
- `home/private_dot_local/private_bin/executable_theme-mode.tmpl` — Arch-only
  `~/.local/bin/theme-mode light|dark|toggle|get|apply`: sets gsettings `color-scheme` +
  `gtk-theme` (adw-gtk3/-dark) + `icon-theme` (Flat Remix Light/Dark); mode persists in
  dconf. Run with `apply` at Hyprland start (`hypr/execs.lua.tmpl`) and from the swaync
  "Dark Mode" toggle. Shell (waybar/swaync/rofi/hyprlock) and CLI apps are not switched.
- `home/private_dot_local/private_bin/executable_wallpaper-manager.tmpl` —
  `~/.local/bin/wallpaper-manager {select,set,next,prev,random,restore,list,depth,clock}`: Python
  uv-script; the template picks the shebang (`lookPath "uv"`: uv, else `python3`; stdlib only).
  Drives Quickshell or hyprpaper (Hyprland) and feh (i3); writes
  `~/.cache/wallpapers/state.json` (watched by Quickshell) plus the
  `current.txt`/`thumbs/`/`wall.*`/`hyprpaper.conf` cache used by rofi, hyprlock, and sddm.
  Clock colours come from ImageMagick (`thumbs/<sha256>.colors-*.json`); clock positions
  dragged in the picker persist in `~/.local/state/wallpaper-manager/clock.json`. Also
  writes `~/.config/hypr/hyprlock-depth.conf` (sourced by `hyprlock.conf`; seeded by a
  `create_` file): the whole lock layout. The same clock plus the cutout pre-cropped/dimmed
  to the screen (`~/.cache/wallpapers/lock-fg.png`) over hyprlock's blurred background;
  greeting/password/quote as a column on the clock's centre line, now playing on the free
  edge. Colours are picked per widget against a small copy of the lock backdrop
  (worst of 5 slices). zindex: time 1, cutout 2, card behind a busy column 3, the rest 4.
- `home/private_dot_local/private_bin/executable_wallpaper-depth.tmpl` — Arch-only uv script;
  the template adds `onnxruntime-gpu[cuda,cudnn]` (own CUDA/cuDNN wheels) when
  `.chezmoitemplates/nvidia-mode` ≠ `none`, else `onnxruntime`.
  Foreground mask = Depth Anything V2 (nearer than the scene behind the clock) ∪ rembg
  `birefnet-general` subject (CPU fallback: it needs > 8 GB VRAM). Writes
  `~/.cache/wallpapers/depth/<sha256>.png` + `.json` (clock position), caches the raw maps
  (`.depth.png`, `.subject.png`) so `--clock X,Y` refits in < 1 s, or `.none` when nothing
  overlaps the clock. `--prepare` only fetches the models and writes `depth/.prepared` (sha256
  of the script). wallpaper-manager queues requests in `depth/queue.txt` (deduplicated, current
  wallpaper first) for a single flock'd `_depth` worker (log: `depth/worker.log`). If
  `.prepared` doesn't match, the worker runs `--prepare` first and notifies after 3 s (the
  first uv sync on NVIDIA downloads a few GB of CUDA wheels).
