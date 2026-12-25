# Exercise pictures

The five exercise pictures in `app/mother.html` (`EXP`) are 3D renders made for this app; they show no real person.
The body shape and skeleton are the MakeHuman base mesh, whose assets are released under CC0 1.0. Clothes, scarf, poses and scene are made here.

    pip install bpy numpy scipy pillow
    MAKEHUMAN_DATA=/path/to/makehuman/makehuman/data python fig.py walk     # walk, cat, ball, lean, calf; add 1 for a quick preview

Each picture has a clear background: put it on #fdf1f1, save as WebP (quality 82) and paste it into `EXP` as a data URI. Then run `node tools/csp.js`.
