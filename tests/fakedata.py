"""Synthetic Olist-shaped zip for tests. Fake values only; no real data."""

from __future__ import annotations

import io
import random
import zipfile
from pathlib import Path

import pandas as pd


def make_zip(path: Path, n_orders: int = 600, seed: int = 7) -> Path:
    rnd = random.Random(seed)
    states = ["SP", "RJ", "MG", "RS", "BA"]
    cats = {
        "beleza_saude": "health_beauty",
        "cama_mesa_banho": "bed_bath_table",
        "esporte_lazer": "sports_leisure",
    }
    sellers = [f"s{i:03d}" for i in range(20)]
    products = [(f"p{i}", rnd.choice([*cats, None, "sem_traducao"])) for i in range(30)]
    orders, items, reviews, customers = [], [], [], []
    base = pd.Timestamp("2017-01-01")
    for i in range(n_orders):
        oid, cid = f"o{i}", f"c{i}"
        # Dense Jan 2017 to Jun 2018; a trickle in Sep 2016 and Oct 2018 (partial months).
        if i < 5:
            buy = pd.Timestamp("2016-09-10") + pd.Timedelta(days=i)
        elif i < 10:
            buy = pd.Timestamp("2018-10-02") + pd.Timedelta(days=i)
        else:
            buy = base + pd.Timedelta(days=rnd.randrange(0, 545), hours=rnd.randrange(24))
        status = rnd.choices(
            ["delivered", "shipped", "canceled", "unavailable", "approved"], [80, 6, 6, 3, 5]
        )[0]
        appr = buy + pd.Timedelta(hours=2) if status != "canceled" or rnd.random() < 0.5 else None
        carr = buy + pd.Timedelta(days=2) if status in ("delivered", "shipped") else None
        dele = buy + pd.Timedelta(days=rnd.randrange(3, 30)) if status == "delivered" else None
        est = buy + pd.Timedelta(days=rnd.randrange(10, 25))
        fmt = lambda t: None if t is None else t.strftime("%Y-%m-%d %H:%M:%S")  # noqa: E731
        orders.append([oid, cid, status, fmt(buy), fmt(appr), fmt(carr), fmt(dele), fmt(est)])
        customers.append([cid, f"u{i // 2}", rnd.choice(states)])  # pairs share a person
        if i % 40 != 39:  # a few orders have no items at all
            for k in range(1, rnd.choice([1, 1, 1, 2, 3]) + 1):
                items.append(
                    [
                        oid,
                        k,
                        rnd.choice(products)[0],
                        rnd.choice(sellers),
                        round(rnd.uniform(5, 300), 2),
                        round(rnd.uniform(2, 40), 2),
                    ]
                )
        if status == "delivered":
            reviews.append([oid, rnd.randrange(1, 6), "2018-01-01 00:00:00"])
            if i % 25 == 0:  # duplicate review: the later one must win
                reviews.append([oid, 1, "2018-02-01 00:00:00"])
    frames = {
        "olist_orders_dataset.csv": pd.DataFrame(
            orders,
            columns=[
                "order_id",
                "customer_id",
                "order_status",
                "order_purchase_timestamp",
                "order_approved_at",
                "order_delivered_carrier_date",
                "order_delivered_customer_date",
                "order_estimated_delivery_date",
            ],
        ),
        "olist_order_items_dataset.csv": pd.DataFrame(
            items, columns=["order_id", "order_item_id", "product_id", "seller_id", "price", "freight_value"]
        ).assign(shipping_limit_date="2018-01-01 00:00:00"),
        "olist_products_dataset.csv": pd.DataFrame(
            products, columns=["product_id", "product_category_name"]
        ).assign(product_weight_g=100),
        "olist_customers_dataset.csv": pd.DataFrame(
            customers, columns=["customer_id", "customer_unique_id", "customer_state"]
        ).assign(customer_zip_code_prefix="01000", customer_city="x"),
        "olist_order_reviews_dataset.csv": pd.DataFrame(
            reviews, columns=["order_id", "review_score", "review_creation_date"]
        ).assign(review_id="r", review_comment_message="não"),
        "product_category_name_translation.csv": pd.DataFrame(
            list(cats.items()), columns=["product_category_name", "product_category_name_english"]
        ),
        "olist_geolocation_dataset.csv": pd.DataFrame({"geolocation_lat": [0.0]}),  # must be ignored
    }
    with zipfile.ZipFile(path, "w") as zf:
        for name, df in frames.items():
            buf = io.StringIO()
            df.to_csv(buf, index=False)
            zf.writestr(name, buf.getvalue())
    return path
