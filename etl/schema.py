"""Output validation (pandera). Fails the build on out-of-range or misplaced values."""

from __future__ import annotations

import pandera.pandas as pa

# Columns of the published table; order-level measures are nullable (only `first` rows carry them).
ORDER_COLS = [
    "day",
    "cat",
    "state",
    "seller",
    "status",
    "price",
    "freight",
    "first",
    "deliv",
    "late",
    "review",
    "stage",
    "repeat",
    "appr",
    "ship",
]

ORDER_LEVEL = ["deliv", "late", "review", "stage", "repeat", "appr", "ship"]


def schema(n_cat: int, n_state: int, n_seller: int, n_status: int, n_stage: int) -> pa.DataFrameSchema:
    def code(n: int) -> pa.Column:
        return pa.Column("int64", pa.Check.in_range(0, n - 1))

    nullable = {"nullable": True}
    return pa.DataFrameSchema(
        {
            "day": pa.Column("int64", pa.Check.ge(0)),
            "cat": code(n_cat),
            "state": code(n_state),
            "seller": code(n_seller),
            "status": code(n_status),
            "price": pa.Column("int64", pa.Check.ge(0)),
            "freight": pa.Column("int64", pa.Check.ge(0)),
            "first": pa.Column("int64", pa.Check.isin([0, 1])),
            "deliv": pa.Column("Int64", pa.Check.ge(0), **nullable),
            "late": pa.Column("Int64", pa.Check.isin([0, 1]), **nullable),
            "review": pa.Column("Int64", pa.Check.in_range(1, 5), **nullable),
            "stage": pa.Column("Int64", pa.Check.in_range(0, n_stage - 1), **nullable),
            "repeat": pa.Column("Int64", pa.Check.isin([0, 1]), **nullable),
            "appr": pa.Column("Int64", **nullable),
            "ship": pa.Column("Int64", **nullable),
        },
        strict=True,
        ordered=True,
        checks=[
            # Order-level measures exist on first rows only (decision #3).
            pa.Check(
                lambda df: df.loc[df["first"] == 0, ORDER_LEVEL].isna().all().all(),
                error="order-level measure on a non-first row",
            ),
            pa.Check(
                lambda df: df["stage"].notna().eq(df["first"] == 1).all(), error="first row missing stage"
            ),
        ],
    )
