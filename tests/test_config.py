import pytest

from etl import config
from etl.__main__ import main


def test_dataset_and_metrics_load():
    assert config.dataset()["grain"] == "order_item"
    assert {"revenue", "orders"} <= set(config.metrics())


def test_check_command_runs(capsys):
    assert main(["check"]) == 0
    assert "olist" in capsys.readouterr().out


def test_metric_missing_field_is_rejected(tmp_path, monkeypatch):
    bad = tmp_path / "metrics.yml"
    bad.write_text("revenue:\n  label: Revenue\n")
    monkeypatch.setattr(config, "load_yaml", lambda _p: config.yaml.safe_load(bad.read_text()))
    with pytest.raises(ValueError):
        config.metrics()


def test_kpi_list_is_the_six_approved_tiles():
    kpis = list(config.metrics())[:6]
    assert kpis == ["revenue", "orders", "aov", "late_rate", "deliv_days", "review_score"]
    assert config.metrics()["late_rate"]["better"] == "lower"


def test_funnel_steps_lost_and_quality():
    f = config.load_yaml("config/funnel.yml")
    assert [s["name"] for s in f["steps"]] == ["Ordered", "Approved", "Shipped", "Delivered"]
    assert f["lost"] == ["canceled", "unavailable"]
    assert [q["name"] for q in f["quality"]] == ["On time", "Rated 4-5"]
