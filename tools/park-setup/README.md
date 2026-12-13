# Park setup

A private page on the home server: type a park name or number, check the preview, tap
**Create location**. It creates the Wavelog station location (copying callsign, DXCC and zones
from an existing park location) and links it to the active logbook, so qFT8 can pick it.

- Reached from the phone over the VPN only. Only private addresses may connect. Never port-forward it.
- Name search uses the park list pota.k1kfx.com refreshes nightly (650 mi around Lincoln); any
  other park number is looked up on api.pota.app.
- Wavelog's API can't make a location the active one. qFT8 picks the location, so that doesn't matter.
- Duplicate check: a park that already has a location says so instead of making another one.
- QRZ: with QRZ_API_KEY in the settings, new parks get the key and upload "Enabled" (Wavelog's
  scheduled job, set to run nightly so the day is reviewed first). Without it, QRZ upload is off.

## Send PoLo log

In Ham2K PoLo, export the ADIF and save it on the phone. Here, tap **Send PoLo log** and pick the
file. The name doesn't matter (`.adi`, or the `.txt` Android may make of it). Each contact goes to the
Wavelog location of the park written in it (MY_POTA_REF / MY_SIG_INFO), and a missing location is
created. Our own grid is left out, since Wavelog skips contacts whose grid differs from the location's.
Before sending, it compares with what Wavelog has at that park: the same call in the same minute is left
out even if the band or mode differs, and so is the same second and mode with a different call. So a
contact corrected in Wavelog stays corrected and sending twice is safe. (A contact whose time was changed
in Wavelog, or that was deleted there, counts as new.) Contacts without a park aren't sent.

## Install (on the server, once)

1. In Wavelog: Account → API keys → create a key with **read and write** access.
2. Settings file, readable only by you:

```sh
cat > ~/.k1kfx-parks.env <<'EOF'
WAVELOG_URL=http://127.0.0.1:8086
WAVELOG_KEY=paste-the-key-here
PORT=8087
EOF
chmod 600 ~/.k1kfx-parks.env
```

3. Start it on boot:

```sh
sudo tee /etc/systemd/system/k1kfx-parks.service >/dev/null <<EOF
[Unit]
Description=K1KFX park setup page
After=network-online.target docker.service
Wants=network-online.target

[Service]
User=$USER
ExecStart=$(command -v node) $HOME/k1kfx.com/tools/park-setup/server.js $HOME/.k1kfx-parks.env
Restart=on-failure
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload && sudo systemctl enable --now k1kfx-parks
journalctl -u k1kfx-parks -n 20
```

4. On the phone (on the VPN): open `http://<server>:8087`, then Add to Home screen.

After a `git pull`, restart it: `sudo systemctl restart k1kfx-parks`.

Optional settings: `PIN=` (asked once per phone), `TEMPLATE_STATION_ID=` (location to copy from;
default is the newest one with a POTA ref), `STATION_POWER=` (default 50), `QRZ_API_KEY=` (see above), `HOST=` (listen address).
