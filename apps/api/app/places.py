"""The nine cities. Keep in step with apps/web/lib/places.ts."""
CITIES: dict[str, dict] = {
    "dhaka": {"name": "Dhaka", "center": (90.396, 23.782), "km": 12},
    "chattogram": {"name": "Chattogram", "center": (91.812, 22.341), "km": 10},
    "sylhet": {"name": "Sylhet", "center": (91.872, 24.899), "km": 7},
    "rajshahi": {"name": "Rajshahi", "center": (88.6, 24.374), "km": 7},
    "khulna": {"name": "Khulna", "center": (89.553, 22.82), "km": 8},
    "barishal": {"name": "Barishal", "center": (90.362, 22.702), "km": 7},
    "rangpur": {"name": "Rangpur", "center": (89.251, 25.75), "km": 7},
    "mymensingh": {"name": "Mymensingh", "center": (90.402, 24.754), "km": 7},
    "coxsbazar": {"name": "Cox's Bazar", "center": (91.982, 21.432), "km": 7},
}


def inside(line: list, city: str) -> bool:
    (lng0, lat0), km = CITIES[city]["center"], CITIES[city]["km"]
    x, y = km / 102, km / 110.6
    return all(abs(lng - lng0) <= x and abs(lat - lat0) <= y for lng, lat in line)
