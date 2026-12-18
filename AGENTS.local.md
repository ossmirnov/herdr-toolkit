# Local setup notes

## devbox is a `--via` machine through the ssh wrapper

herdr-core runs under launchd with `PATH=/usr/bin:/bin:/usr/sbin:/sbin`, so a plain `hc machine add devbox`
uses `/usr/bin/ssh` and skips `~/.local/bin/ssh`, the wrapper that approves the Tailscale SSH check in Chrome (`~/.config/tailscale-ssh-autoauth/README.md`). Without it the check hangs and
`space.new` fails with "cannot reach devbox: no answer within 20 s". So devbox is added as:

    hc machine add --name devbox --via '/Users/olegsmirnov/.local/bin/ssh -T -o BatchMode=yes -o ServerAliveInterval=15 -o ServerAliveCountMax=4 devbox'

Keep it that way if you ever re-add devbox. No launchd/cron keepalives or timers for logins: only events.

AWS SSO on devbox is renewed (login older than 6 h, or a dead token) by `aws-sso-refresh` in that same folder,
from two events: ssh's `LocalCommand` in `~/.ssh/config`, after a devbox connection of the person's own has
succeeded, and the mod `devbox-aws`, when devbox connects and on activity in devbox terminals. The mod is the
only one that asks for Herdr, so it is an invisible float (`devbox-aws-hook`) in `layouts/my-main.json`:
another layout needs it too. If `aws` says "Token has expired", read `autoauth log-aws` first: every check is
in there, with who asked (`ssh`, `herdr`).

Logins happen only when the person uses devbox, never because herdr-core reconnected (2026-12-18: with the
lid closed and Herdr not running, herdr-core's reconnects in the Mac's dark wakes opened four login tabs).
herdr-core runs under launchd with the Herdr window closed and dials devbox by itself; `~/.local/bin/ssh`
recognises that connection by its parent process, switches `LocalCommand` off for it and lets its Tailscale
check open a tab only while the Herdr app runs. Nothing opens a tab or asks devbox while the Mac is asleep
(`awake` in the autoauth folder). Don't route AWS or any other login through herdr-core's connection again;
"Only when you use devbox" in the autoauth README has the rules.

Each approval opens a Chrome tab (White Circle profile) and goes straight back to the app in front; the tab
closes itself, also when the login never finished (after 5 min). No pinned or otherwise permanent tab: the
person rejected that.

If devbox shows `unreachable` while vm-gogol answers directly, suspect a dead shared connection:
vm-gogol's ControlMaster survives network switches and swallows every client. The wrapper
(`drop_dead_master`) and `ServerAliveInterval 10`/`CountMax 3` on vm-gogol/vm-trump now handle it;
see "Dead shared connections" in the autoauth README. Check with
`ssh -O check vm-gogol` + `lsof -nP -a -p <pid> -iTCP` (source address vs `ifconfig`).

`~/.ssh/config`'s `devbox` jumps through **vm-gogol** (moved off vm-trump on 2026-12-11: command
round trip ~490 ms vs ~830 ms). The wrapper keys on the alias `devbox`, the only one
automated (2026-12-16; `aws-dev` is retired), so the jump host doesn't matter to auto-auth. vm-trump's Outline/port-443 fallback does not cover vm-gogol.
