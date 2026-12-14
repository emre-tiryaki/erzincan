"""Clip an Overpass highway extract (out geom) to OSM relation 1754243. Requires Shapely 2."""
import json
import sys
from pathlib import Path

from shapely.geometry import LineString
from shapely.ops import polygonize, unary_union


def line(row):
    return LineString([(p["lon"], p["lat"]) for p in row["geometry"]])


def parts(geometry):
    if geometry.geom_type == "LineString" and not geometry.is_empty:
        yield geometry
    elif hasattr(geometry, "geoms"):
        for child in geometry.geoms:
            yield from parts(child)


def convert(source, destination):
    data = json.loads(Path(source).read_text(encoding="utf-8"))
    if data.get("remark"):
        raise ValueError(data["remark"])
    boundary = next(r for r in data["elements"] if r["type"] == "relation" and r["id"] == 1754243)
    outer, inner = (list(polygonize([line(m) for m in boundary["members"] if m["role"] == role]))
                    for role in ("outer", "inner"))
    district = unary_union(outer).difference(unary_union(inner))
    if district.is_empty:
        raise ValueError("District boundary is empty")
    parents, records, nodes = {}, {}, {}

    def root(way):
        while parents[way] != way:
            parents[way] = parents[parents[way]]
            way = parents[way]
        return way

    for row in sorted(data["elements"], key=lambda r: r["id"]):
        tags = row.get("tags", {})
        if row["type"] != "way" or "highway" not in tags or len(row.get("geometry", [])) < 2:
            continue
        lines = [[[round(y, 7), round(x, 7)] for x, y in part.coords]
                 for part in parts(line(row).intersection(district))]
        if not lines:
            continue
        way = row["id"]
        name = tags.get("name") or tags.get("ref")
        parents[way] = way
        records[way] = (name, tags["highway"], lines)
        if name:
            for node in row["nodes"]:
                key = (name, node)
                other = nodes.setdefault(key, way)
                left, right = root(way), root(other)
                parents[max(left, right)] = min(left, right)

    groups = {}
    for way, (name, highway, lines) in records.items():
        parent = root(way)
        group = groups.setdefault(parent, {"id": f"osm-{parent}", "name": name or f"İsimsiz yol · OSM {parent}",
                                           "highway": highway, "sourceWayIds": [], "lines": []})
        group["sourceWayIds"].append(way)
        group["lines"].extend(lines)
    if len(groups) < 1000:
        raise ValueError("Incomplete district extract")
    output = Path(destination)
    output.parent.mkdir(parents=True, exist_ok=True)
    snapshot = {"relationId": 1754243, "snapshot": data["osm3s"]["timestamp_osm_base"],
                "source": "OpenStreetMap contributors", "license": "ODbL-1.0", "roads": list(groups.values())}
    output.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(groups)} roads, {len(records)} OSM ways")


if __name__ == "__main__":
    convert(*sys.argv[1:])
