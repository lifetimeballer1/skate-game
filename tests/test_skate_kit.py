import json
import struct
from pathlib import Path

import pytest

from rogersville_world.skate_kit import (
    KENNEY_TIER2_PICKS,
    build_bench,
    build_light_pole,
    build_parking_block,
    build_picnic_table,
    build_skate_handrail,
    build_skate_ledge,
    build_stair_set,
    build_tier2_archetypes,
)


def test_skate_prop_ergonomic_heights():
    rail = build_skate_handrail(length=4.0, height=0.75)
    rail_max_z = max(v[2] for v in rail.verts)
    assert 0.70 <= rail_max_z <= 0.80

    ledge = build_skate_ledge(length=4.0, width=0.8, height=0.45)
    ledge_max_z = max(v[2] for v in ledge.verts)
    assert 0.40 <= ledge_max_z <= 0.55

    stairs = build_stair_set(step_count=6)
    assert max(v[2] for v in stairs.verts) > 0.8


def test_archetype_vertex_budget():
    archetypes = build_tier2_archetypes()
    assert len(archetypes) >= 6
    for name, buf in archetypes.items():
        assert len(buf.verts) <= 160, f"{name} too dense: {len(buf.verts)}"
        assert len(buf.faces) > 0
    for prop_fn in (build_parking_block, build_bench, build_picnic_table, build_light_pole):
        buf = prop_fn()
        assert len(buf.verts) <= 120


# AF-005 thumbnail-verified dims (W x D x H at target width) from the Blender
# slot report; uniform scale of the GLB POSITION bounds must reproduce them.
_KENNEY_EXPECTED_DIMS = {
    "n": (12.0, 9.3, 7.7), "g": (12.0, 9.8, 6.4), "a": (12.0, 9.5, 7.7),
    "m": (12.0, 11.8, 6.2), "h": (12.0, 8.5, 6.8), "u": (10.0, 7.6, 8.0),
}


def test_kenney_tier2_picks_match_glb_dims():
    assert set(KENNEY_TIER2_PICKS) == set(_KENNEY_EXPECTED_DIMS)
    assert KENNEY_TIER2_PICKS["u"] == ("lakeside_cabin", 10.0)
    assert all(v[0] == "ranch_house" and v[1] == 12.0
               for k, v in KENNEY_TIER2_PICKS.items() if k != "u")
    glb_dir = (Path(__file__).resolve().parents[1] / "assets" / "imported"
               / "kenney_suburban" / "extracted" / "Models" / "GLB format")
    # This licensed CC0 asset pack is intentionally kept local and is not committed.
    # Preserve the dimension check on developer machines that have extracted it,
    # but do not fail clean-checkout CI solely because the optional pack is absent.
    missing = [code for code in KENNEY_TIER2_PICKS
               if not (glb_dir / f"building-type-{code}.glb").is_file()]
    if missing:
        pytest.skip("Kenney Suburban GLBs are local/untracked; extract the asset pack to run this check")

    for code, (_kind, target_w) in KENNEY_TIER2_PICKS.items():
        data = (glb_dir / f"building-type-{code}.glb").read_bytes()
        clen = struct.unpack_from("<I", data, 12)[0]
        gltf = json.loads(data[20:20 + clen])
        # Single colormap material/mesh: the no-recolor assumption the loader
        # relies on (materials keep their own texture, never trim tiles).
        assert len(gltf["materials"]) == len(gltf["meshes"]) == 1
        pos = gltf["accessors"][gltf["meshes"][0]["primitives"][0]["attributes"]["POSITION"]]
        ext = [pos["max"][i] - pos["min"][i] for i in range(3)]  # glTF: x, y-up, z
        s = target_w / ext[0]
        dims = (ext[0] * s, ext[2] * s, ext[1] * s)
        for got, want in zip(dims, _KENNEY_EXPECTED_DIMS[code]):
            assert abs(got - want) < 0.3, f"{code}: {dims} != {_KENNEY_EXPECTED_DIMS[code]}"
