# SafeSpace

A Hebrew and English shelter-planning web app for the iPhone Home Screen. It opens on the camera: turn once, and it names the place, builds a rough 3D scan and shows where to sit. No build and no server: pictures are read on the phone and dropped, and rooms stay in `localStorage`. `?tools` opens the plans and manual tools, `?em` opens Emergency mode.

It is not a Home Front Command app, is not approved by it, sends no alerts, and has not been reviewed by a protection expert.

## Files

- `geo.js` room geometry, compass and tilt maths. Metres, x right, z down the plan. `north.axis` is the true bearing of the room's up direction.
- `direction.js` the experimental direction model. `threat(from)` is the only place that turns a source bearing into a travel heading.
- `safety.js` the official engine. It reads `guidelines.json` and never uses the direction model.
- `guidelines.json` every rule with its quote, source and date. Update guidance here, not in code.
- `scan.js` the LiDAR-style scan. It stores which directions the camera faced, and works out the points from the marked walls and objects. It measures no depth.
- `see.js` turns recognised pictures into a rough room, the kind of place, its things and the spot to sit. Distances come from the phone's tilt and the line where the floor or ceiling ends, not from the model.
- `ai/` the picture model and TensorFlow.js, run by `ai/worker.js`. Credits in `ai/NOTICE.txt`.
- `measure.js` sensors and camera. `ui.js` drawings. `app.js` screens and saved data. `sw.js` offline copy.

## Rules to keep

- Raise `V` in `sw.js` on every release, or installed phones keep the old files. Raise `BRAIN` there only when something in `ai/` changes: it makes every phone download 7 MB again.
- A label on the scan means something was recognised. Effects may be decoration, labels may not.
- The guidance decides which spots are allowed. The direction only orders them.
- A mamad cannot be told from a picture, so the person marks it.
- Keep old saves and backups loading: `clean()` in `app.js` is the only way data gets in.
- Official is green, experimental is hatched amber. Never merge them into one score.

## Checks

    node test.js
    python3 -m http.server 8123 &
    node e2e.js [screenshot-folder]    # needs Playwright
    node look.js [name filter]        # the camera screen with a made-up room and model
    node faults.js [name filter]      # faults: calls, frozen sensors, full storage, two tabs, random taps
    xvfb-run -a node webkit.js        # main paths in WebKitGTK (apt: webkit2gtk-driver, xvfb)
