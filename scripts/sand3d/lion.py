"""Generate the first ABASS ACADEMY animal model with sand3d.

Run with Python 3.13 and sand3d installed:
    python scripts/sand3d/lion.py

The exported GLB can be placed in public/models/lion.glb.
"""
from pathlib import Path
import sand3d as s3d

OUT = Path("public/models/lion.glb")
OUT.parent.mkdir(parents=True, exist_ok=True)

# Sand3D uses millimetres by default. Each named part is independently editable.
mane = s3d.sphere("mane", 190)
s3d.material(mane, "plastic", color="#96521f", roughness=0.82)

face = s3d.at(s3d.sphere("face", 142), y=42, z=24)
s3d.material(face, "plastic", color="#e0a64b", roughness=0.78)

muzzle = s3d.at(s3d.sphere("muzzle", 74), y=104, z=7)
s3d.material(muzzle, "plastic", color="#efbe70", roughness=0.8)

nose = s3d.at(s3d.sphere("nose", 23), y=145, z=16)
s3d.material(nose, "rubber", color="#372823", roughness=0.55)

parts = [mane, face, muzzle, nose]
for side in (-1, 1):
    ear = s3d.at(s3d.sphere(f"ear_{side}", 54), x=side * 70, y=4, z=126)
    s3d.material(ear, "plastic", color="#d29746")
    inner = s3d.at(s3d.sphere(f"inner_ear_{side}", 27), x=side * 70, y=25, z=132)
    s3d.material(inner, "plastic", color="#be5b52")
    eye = s3d.at(s3d.sphere(f"eye_{side}", 17), x=side * 34, y=103, z=59)
    s3d.material(eye, "glossy_plastic", color="#201b18")
    parts.extend([ear, inner, eye])

lion = s3d.group("abass_lion", *parts)
s3d.export(lion, str(OUT))
print(f"Exported {OUT}")
