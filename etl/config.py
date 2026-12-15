"""Load dataset and metric config. Everything dataset-specific lives in YAML, not code."""
from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml

ROOT = Path(__file__).resolve().parent.parent


def load_yaml(path: str | Path) -> dict[str, Any]:
    p = Path(path)
    if not p.is_absolute():
        p = ROOT / p
    with p.open(encoding="utf-8") as fh:
        data = yaml.safe_load(fh)
    if not isinstance(data, dict):
        raise ValueError(f"{p} must contain a mapping at the top level")
    return data


def dataset(name: str = "olist") -> dict[str, Any]:
    cfg = load_yaml(f"datasets/{name}.yml")
    for key in ("name", "grain", "publish_dir"):
        if key not in cfg:
            raise ValueError(f"datasets/{name}.yml is missing '{key}'")
    return cfg


def metrics() -> dict[str, Any]:
    cfg = load_yaml("config/metrics.yml")
    for key, m in cfg.items():
        missing = [f for f in ("label", "definition", "format", "better") if f not in m]
        if missing:
            raise ValueError(f"metric '{key}' is missing {missing}")
    return cfg
