// tmux-style prefix: ctrl-b (keys.json: "mod.open:prefix") opens this popup,
// the next key runs a command, then it closes. Esc or any unbound key cancels.
// In a terminal running tmux, ctrl-b goes straight to tmux instead (no popup).
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { run, hc, focused, terminals, spaces, props, openOverlay, closeOverlay, notify, theme, checking } from "herdr";

// Floating tools, like tmux `display-popup -E`: typed key -> program.
const TOOLS = { G: "lazygit", e: "yazi" };

// [label shown in the hint, keys (keystroke or typed char), command, args, stay open?]
const BINDS = [
  ["c", ["c"], "new tab", "tab.new", {}],
  ["n / p", ["n"], "next / prev tab", "tab.next", {}],
  ["", ["p"], "prev tab", "tab.prev", {}],
  ["1–9", [], "go to tab", null],
  ["%", ["%"], "split right", "pane.split", { direction: "right" }],
  ['"', ['"'], "split down", "pane.split", { direction: "down" }],
  ["←↓↑→ / hjkl", ["left", "h"], "move to pane", "pane.go", { direction: "left" }],
  ["", ["down", "j"], "", "pane.go", { direction: "down" }],
  ["", ["up", "k"], "", "pane.go", { direction: "up" }],
  ["", ["right", "l"], "", "pane.go", { direction: "right" }],
  ["ctrl-←↓↑→", ["ctrl-left"], "resize pane (repeats)", "pane.resize", { direction: "left" }, true],
  ["", ["ctrl-down"], "", "pane.resize", { direction: "down" }, true],
  ["", ["ctrl-up"], "", "pane.resize", { direction: "up" }, true],
  ["", ["ctrl-right"], "", "pane.resize", { direction: "right" }, true],
  ["z", ["z"], "zoom pane", "pane.zoom", {}],
  ["x", ["x"], "close pane", "pane.close", {}],
  ["&", ["&"], "close tab", "tab.close", {}],
  [",", [","], "rename tab", "tab.rename", {}],
  ["$", ["$"], "rename space", "space.rename", {}],
  ["( / )", ["("], "prev / next space", "space.prev", {}],
  ["", [")"], "", "space.next", {}],
  ["w / s", ["w", "s"], "go to…", "mod.open", { name: "picker" }],
  ["?", ["?"], "all keys", "app.help", {}],
  ["G", [], "lazygit popup", null],
  ["e", [], "yazi popup", null],
  ["ctrl-b", [], "send ctrl-b to program", null],
];

export default class Prefix extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    // The terminal that had the keyboard when the prefix was pressed.
    this.terminal = focused()?.terminal ?? null;
    // tmux owns ctrl-b in its own terminals: hand it over and don't show the popup.
    const program = terminals().find((t) => t.address === this.terminal)?.program;
    this.passthrough = !checking() && program?.key === "tmux";
    if (this.passthrough) return this.sendPrefix();
    this.handle.focus();
    if (!checking()) cx.timer.after(600, () => this.handle.focus());
  }

  // Press a real ctrl-b in the terminal (hc keys presses keys; hc send would add Enter).
  sendPrefix() {
    this.close();
    if (this.terminal) hc(["keys", this.terminal, "ctrl+b"]);
  }

  close() { closeOverlay(props().overlay); }

  key(e, cx) {
    const ch = e.key_char;
    const ks = e.keystroke;
    cx.stop_propagation();
    if (ks === "escape") return this.close();
    if (ks === "ctrl-b") return this.sendPrefix();
    if (ch && !e.modifiers.control && TOOLS[ch]) return this.openTool(TOOLS[ch], cx);
    if (/^[1-9]$/.test(ks)) { this.close(); return run("tab.select", { index: Number(ks) }); }
    const b = BINDS.find((b) => b[3] && b[1].some((k) => k === ks || (ch && k === ch && !e.modifiers.control)));
    if (!b) return this.close();           // unbound key: cancel, like tmux
    if (!b[5]) this.close();
    run(b[3], b[4]);
  }

  // Start the tool in the focused terminal's folder (on its machine) and show it in a
  // centered 90% dialog. Esc goes to the tool; the dialog closes when the tool exits.
  openTool(tool, cx) {
    if (this.starting) return;
    this.starting = true;
    const f = focused();
    const machine = spaces().find((s) => s.id === f?.space)?.machine ?? null;
    // Interactive shell so its PATH (mise) applies; exec so quitting the tool ends the terminal.
    const args = ["run", "--bg", "--json", "--no-parent", "--no-notify", "--rm", "--label", `herdr.popup=${tool}`];
    if (f?.cwd) args.push("--cwd", f.cwd);
    if (machine) args.push("--on", machine);
    args.push("--", "sh", "-c", 'exec "${SHELL:-sh}" -ic "exec $0"', tool);
    cx.spawn(async (cx) => {
      let address = null, error = null;
      try {
        const r = await hc(args);
        const out = JSON.parse(r.stdout || "{}");
        address = out.address ?? null;
        error = out.error?.message ?? (address ? null : (r.stderr || `hc exited ${r.code}`));
      } catch (err) { error = String(err); }
      // Close this popup first: the tool's dialog only gets the keyboard if nothing else
      // holds it when it opens (pane.focus can't reach a terminal inside an overlay).
      this.close();
      if (address) {
        openOverlay({ kind: "dialog", modal: true, width: 0.9, height: 0.9,
                      layout: { type: "block", content: { terminal: address } } });
      } else {
        notify({ title: `Couldn't start ${tool}`, body: error ?? "", level: "error" });
      }
    });
  }

  render(cx) {
    if (this.passthrough) return div();
    const t = theme();
    const rows = BINDS.filter((b) => b[0]);
    const half = Math.ceil(rows.length / 2);
    const col = (list) => v_flex().flex_1().gap(3).children(list.map((b, i) =>
      h_flex().gap(10).items_center()
        .child(div().w(92).flex_none().text_color(t.accent).font_semibold().child(b[0]))
        .child(div().text_color(t.muted).truncate().child(b[2]))));
    return v_flex().id("prefix").track_focus(this.handle)
      .on_key_down((e, cx) => this.key(e, cx))
      .size_full().p(16).gap(10).bg(t.popover).text_size(12)
      .child(h_flex().items_center().justify_between()
        .child(div().text_size(14).font_semibold().text_color(t.foreground).child("Prefix  ctrl-b"))
        .child(div().text_size(11).text_color(t.dim).child("Esc to cancel")))
      .child(h_flex().gap(18).items_start().child(col(rows.slice(0, half))).child(col(rows.slice(half))));
  }
}
