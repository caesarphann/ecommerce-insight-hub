"""CLI entry point: `python -m etl <command>`.

  check    validate the YAML config
(`build` arrives in Milestone 2.)
"""
from __future__ import annotations

import argparse

from . import config


def cmd_check(_: argparse.Namespace) -> int:
    ds = config.dataset()
    print(f"dataset {ds['name']}: grain {ds['grain']}; metrics: {len(config.metrics())}")
    return 0


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="python -m etl", description="Insight Hub pipeline")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("check", help="validate the YAML config").set_defaults(fn=cmd_check)
    args = p.parse_args(argv)
    return args.fn(args)


if __name__ == "__main__":
    raise SystemExit(main())
