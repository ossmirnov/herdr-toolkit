// Devbox AWS: keeps devbox's AWS SSO session alive while devbox is in use in Herdr.
//
// An AWS session lasts 12 h and is renewed when the last login is over 6 h old.
// Your own `ssh devbox` checks that when it connects (LocalCommand in
// ~/.ssh/config). Herdr's terminals don't connect: herdr-core, a background
// service, holds one connection for all of them and redials it by itself, with
// the window closed and for seconds while the Mac sleeps. That is not you using
// devbox, so it starts no check (~/.local/bin/ssh). This mod does, and it only
// runs while Herdr is open.
//
// Herdr renders this mod again whenever something happens in a terminal: you
// switch to it, it opens, a program starts, an agent begins or finishes a
// turn (not on typing or output), and when devbox connects. If that
// leaves devbox connected with a live terminal, it runs the same script the
// connections run, at most once a minute. The script decides: it looks at one
// file's age (7 ms), asks devbox itself only every 30 minutes, and does nothing
// while the Mac is asleep. There is no timer; with nothing going on, nothing runs.
//
// It draws nothing: an empty floating block on the layout's root.
import { View, div } from "gpui-kit";
import { checking, exec, focused, home, machines, notify, terminals } from "herdr";

const MACHINE = "devbox";         // its name in `hc machine ls`, and its ssh alias
const EVERY = 60 * 1000;          // ms between two runs of the script
const TIMEOUT = 8 * 60 * 1000;    // the script waits for another one under way (4 min), then logs in (3 min)
// Exit codes that need no one: 0 fresh, renewed or not the moment (the Mac is
// asleep), 255 devbox not reached (the next render tries again), 75 another
// login is still under way.
const QUIET = new Set([0, 75, 255]);

export default class DevboxAws extends View {
  init() { this.ranAt = 0; this.running = false; }

  inUse() {
    return machines().some((m) => m.name === MACHINE && m.layout === "ready")
      && terminals().some((t) => t.state === "live" && String(t.address).startsWith(`${MACHINE}/`));
  }

  async renew() {
    const dir = `${home()}/.config/tailscale-ssh-autoauth`;
    try {
      const r = await exec(`${dir}/aws-sso-refresh`, [MACHINE, "herdr"], { timeout: TIMEOUT });   // "herdr": who asks, for log.aws
      if (QUIET.has(r.code)) return;
      notify({ title: "AWS login on devbox didn't finish", body: "Chrome may be waiting for you (White Circle profile). It tries again by itself; details: autoauth log-aws.", level: "error" });
    } catch (e) {
      notify({ title: "Couldn't renew the AWS login on devbox", body: String(e?.message ?? e), level: "error" });
    } finally {
      this.running = false;
    }
  }

  render(cx) {
    focused();   // read so that switching terminals renders again
    if (!this.running && Date.now() - this.ranAt >= EVERY && !checking() && this.inUse()) {
      this.running = true;
      this.ranAt = Date.now();
      cx.spawn(() => this.renew());
    }
    return div();
  }
}
