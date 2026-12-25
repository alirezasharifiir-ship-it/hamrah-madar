# Exercise pictures

The five exercise pictures in `app/mother.html` (`EXP`) are 3D renders made for this app; they show no real person.
The body shape and skeleton are the MakeHuman base mesh, whose assets are released under CC0 1.0. Clothes, scarf, poses and scene are made here.

    pip install bpy numpy scipy pillow
    MAKEHUMAN_DATA=/path/to/makehuman/makehuman/data python fig.py walk     # walk, cat, ball, lean, calf; add 1 for a quick preview

Each picture has a clear background: put it on #fdf1f1, save as WebP (quality 82) and paste it into `EXP` as a data URI. Then run `node tools/csp.js`.

# Weekly pictures

`app/weeks/4.webp` to `42.webp` are computer renders made for this app, not photographs or scans. From week 11 the body starts from the MakeHuman baby shapes (CC0 1.0); proportions, pose, skin and cord are set in `fetus/fetus.py`. Weeks 6 to 10 (`embryo.py`), 5 (`disc.py`) and 4 (`cells.py`) are modelled here from scratch. Weeks 41 and 42 use the week 40 body.

    cd fetus; pip install scikit-image
    MAKEHUMAN_DATA=... python weeks.py 0 1 640 20     # part, number of parts, size, samples; add a list such as 5,8 for some weeks only
    python still.py                                    # writes out/*.webp for app/weeks

If a picture changes, change `V` in `app/sw.js` so that phones fetch it again. A midwife or doctor has to approve the pictures before release.
