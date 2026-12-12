# Local setup notes

## devbox is a `--via` machine through the ssh wrapper

herdr-core runs under launchd with `PATH=/usr/bin:/bin:/usr/sbin:/sbin`, so a plain `hc machine add devbox`
uses `/usr/bin/ssh` and skips `~/.local/bin/ssh`, the wrapper that approves the Tailscale SSH check and
renews AWS SSO in Chrome (`~/.config/tailscale-ssh-autoauth/README.md`). Without it the check hangs and
`space.new` fails with "cannot reach devbox: no answer within 20 s". So devbox is added as:

    hc machine add --name devbox --via '/Users/olegsmirnov/.local/bin/ssh -T -o BatchMode=yes -o ServerAliveInterval=15 -o ServerAliveCountMax=4 devbox'

Keep it that way if you ever re-add devbox. Logins must happen only on a connection attempt: no
launchd/cron keepalives.

If devbox shows `unreachable` while vm-gogol answers directly, suspect a dead shared connection:
vm-gogol's ControlMaster survives network switches and swallows every client. The wrapper
(`drop_dead_master`) and `ServerAliveInterval 10`/`CountMax 3` on vm-gogol/vm-trump now handle it;
see "Dead shared connections" in the autoauth README. Check with
`ssh -O check vm-gogol` + `lsof -nP -a -p <pid> -iTCP` (source address vs `ifconfig`).

`~/.ssh/config`'s `devbox` jumps through **vm-gogol** (moved off vm-trump on 2026-12-11: command
round trip ~490 ms vs ~830 ms). The wrapper keys on `hostname devbox-oleg`, so the jump host doesn't
matter to auto-auth. vm-trump's Outline/port-443 fallback does not cover vm-gogol.
