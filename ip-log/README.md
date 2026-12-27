# IP log

Keeps a permanent log of this computer's public IPv4 address. It checks every hour, within a few minutes of the hour, and adds a line only when the address has changed.

```
time,ip
2026-01-01T09:02:11-07:00,192.0.2.1
2026-01-14T17:03:40-07:00,192.0.2.57
```

## Files

| File | Purpose |
| --- | --- |
| `ip-log.sh` | Looks up the address using api.ipify.org and updates the log |
| `ip-log.service` | systemd unit that runs the script once |
| `ip-log.timer` | systemd timer that starts the service every hour |
| `ip-log.csv` | The log. Created on the first run and ignored by git, so addresses stay off GitHub |

## Install

`ip-log.service` contains the full path to `ip-log.sh`. Check that it's right for your computer, then run these from this folder:

```
mkdir -p ~/.config/systemd/user
cp ip-log.service ip-log.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now ip-log.timer
```

To let it run when you aren't logged in, turn on lingering: `loginctl enable-linger`.

If you move this folder, update the path in `ip-log.service` and repeat the steps above.

## Everyday commands

| Task | Command |
| --- | --- |
| Check now | `systemctl --user start ip-log.service` |
| See the next scheduled check | `systemctl --user list-timers ip-log.timer` |
| See past runs and failures | `journalctl --user -u ip-log` |
| Turn it off | `systemctl --user disable --now ip-log.timer` |

## Good to know

- **Computer off or asleep:** a missed check runs once the computer is back on. A change that happened in the meantime gets the time it was noticed, not the time it happened.
- **Failed checks:** these aren't added to the log. They appear in the journal, and the next hourly check tries again.
- **VPN:** connecting to a VPN can log its address as a change, and disconnecting can log another.
- **Returning addresses:** if an earlier address comes back, it's logged again as a new line.
