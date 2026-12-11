# My Herdr setup

## Managed by chezmoi

This folder is shared across my machines through chezmoi (`~/.local/share/chezmoi/home/private_dot_config/herdr-app/`).
Only these are managed; everything else here is Herdr's and stays unmanaged:

- `settings.json`: `modify_settings.json` pins only `font`, `font_size` (16 desktop, 14 laptop, by
  `.chassisType`) and `theme`; Herdr's Settings screen owns every other key. Change a pinned value in
  the chezmoi source, not here (a local edit is undone on the next `chezmoi apply`).
- `keys.json`: `modify_keys.json` adds only my bindings (`ctrl-b`) on top of the table Herdr generated
  for that OS (macOS defaults differ). A new binding of mine goes in that file too, not just here.
- `themes/dotfiles-{light,dark}.json`: rendered from `.chezmoitemplates/herdr/theme.json.tmpl`; edit that, not these.
- `mods/prefix/`, `AGENTS.local.md`: plain files. After editing here, `chezmoi re-add` them.
  (`*.d.ts` and `jsconfig.json` in mod folders are Herdr's and ignored.)

A new mod or layout of mine: `chezmoi add` it. Check drift with `chezmoi status ~/.config/herdr-app`
or `chezmoi diff -r ~/.config/herdr-app` (`chezmoi diff` on a folder without `-r` shows nothing).

### Bringing local edits back to chezmoi

I sometimes change things here directly. After any change in this folder, **ask me whether to bring
it back to chezmoi before doing it**; don't sync on your own, and if I say no, leave the source alone.
If yes, by file kind:

- Plain files (`mods/*`, `AGENTS.local.md`, a new mod/layout): `chezmoi re-add <file>`, or
  `chezmoi add <file>` if it isn't managed yet.
- `keys.json` / `settings.json`: never `re-add` (it would replace the modify template with this
  machine's full file). Add the binding/key as a `setValueAtPath` line in `modify_keys.json` /
  `modify_settings.json` in the source instead.
- `themes/dotfiles-*.json`: edit `.chezmoitemplates/herdr/theme.json.tmpl` (or the colour scheme).

Then `chezmoi status ~/.config/herdr-app` should be empty. Committing is a separate ask.

## Setup notes

- Theme: from the chezmoi colour scheme (`.colorScheme.name`: catppuccin, rose-pine, tokyonight).
  `themes/dotfiles-light.json` and `dotfiles-dark.json` are rendered by chezmoi from that palette;
  `settings.json` → `"theme": {"light": "dotfiles-light", "dark": "dotfiles-dark"}`. No `appearance`
  line: it follows the system light/dark. (Catppuccin Frappé was tried and removed; don't bring it back.)
  CLI tools (starship, zsh highlighting, fzf, bat, delta, lazygit, tmux) use the 16 ANSI slots only,
  so they follow the theme. Two slots are deliberately not Catppuccin's: bright yellow/blue/magenta
  are peach/lavender/mauve, and black is surface1 in light too (the subtle background). Keep both.
- tmux-style prefix: `ctrl-b` (global in `keys.json`) runs `mod.open:prefix`. `mods/prefix/` is mine;
  the next key runs a command (tmux defaults: c, n/p, 1–9, % ", arrows/hjkl, ctrl-arrows resize,
  z, x, &, `,`, $, ( ), w/s, ?), and ctrl-b ctrl-b sends a literal ctrl-b to the terminal.
  In a terminal whose program is tmux (`terminals()[i].program.key === "tmux"`), ctrl-b skips
  the popup and goes straight to tmux. Raw keys go via `hc keys <t> ctrl+b` (`hc send` adds Enter).
  ssh-then-tmux isn't detected (the program is ssh).
- Popups like my tmux `display-popup -E` binds: prefix `G` lazygit, `e` yazi. The prefix mod runs
  `hc run --bg --no-parent --rm --label herdr.popup=<tool>` in the focused terminal's folder/machine,
  via `$SHELL -ic "exec <tool>"` (mise is only on PATH in interactive zsh), and shows it in a modal
  90% dialog with a layout terminal block; quitting the tool closes it.
  Gotchas: close the prefix overlay _before_ openOverlay or the terminal never gets the keyboard;
  `pane.focus {terminal}` can't reach overlay terminals; `terminal.peek` only takes Herdr-known terminals.
- Testing with real keys on the Arch desktop's Hyprland (Lua config):
  `hyprctl dispatch 'hl.dsp.send_shortcut({ mods = "CTRL", key = "b", window = "class:herdr-app" })'`.
- Clipboard (Arch desktop): my Mac's Herdr reaches this PC through `herdr-core connect` over ssh, so its terminals
  are started by herdr-core and have no `$SSH_CONNECTION` (and do have `WAYLAND_DISPLAY`). Tools
  that only send OSC 52 under ssh copy to this PC instead of the Mac: nvim's smartyank needs
  `osc52.ssh_only = false` (~/.config/nvim). Herdr takes OSC 52 with BEL or ST and tmux's empty
  selection (`52;;`, via `set-buffer -w`). On Wayland it only lands while Herdr has focus, so test
  with Herdr focused; test tabs keep an interactive shell open after the command exits (close them).
