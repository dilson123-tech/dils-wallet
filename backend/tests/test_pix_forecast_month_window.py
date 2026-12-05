"""
GET /api/v1/pix/forecast — janela mensal e projeção conservadora (AG-12.5.6.2).

- saldo_atual: saldo acumulado oficial do PixLedger;
- entradas_mes / saidas_mes: somente o mês civil em America/Sao_Paulo;
- previsao_fim_mes = saldo_atual - (saidas_mes / dia_atual) * dias_restantes;
- sem histórico ou sem movimentação no mês: nivel_risco = "indisponivel".

Os registros são gravados em UTC naive (como o SQLite devolve) e o "agora"
é congelado via pix.datetime.utcnow.
"""
import json
import os
from datetime import datetime
from decimal import Decimal
from types import SimpleNamespace

os.environ.setdefault("SECRET_KEY", "pix-forecast-month-window-test-secret")
os.environ.setdefault("JWT_SECRET", os.environ["SECRET_KEY"])

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models.pix_ledger import PixLedger
from app.api.v1.routes import pix

NUMERIC_KEYS = ("saldo_atual", "entradas_mes", "saidas_mes", "previsao_fim_mes")
PUBLIC_KEYS = {
    "saldo_atual", "entradas_mes", "saidas_mes", "previsao_fim_mes",
    "nivel_risco", "analise", "recomendacoes",
}


@pytest.fixture()
def freeze(monkeypatch):
    state = {"now": datetime(2026, 1, 10, 12, 0, 0)}

    class _FixedDatetime(datetime):
        @classmethod
        def utcnow(cls):
            return state["now"]

    monkeypatch.setattr(pix, "datetime", _FixedDatetime)

    def _set(now):
        state["now"] = now

    return _set


@pytest.fixture()
def db_session(freeze):
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(bind=engine)
    session = sessionmaker(bind=engine)()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


def _add(db, kind, amount, created_at, user_id=1):
    db.add(PixLedger(
        user_id=user_id, kind=kind, amount=Decimal(amount), created_at=created_at,
    ))
    db.commit()


def _forecast(db, uid=1):
    resp = pix.get_forecast(db=db, current_user=SimpleNamespace(id=uid))
    assert resp.status_code == 200
    payload = json.loads(resp.body)
    assert set(payload) == PUBLIC_KEYS
    for key in NUMERIC_KEYS:
        assert isinstance(payload[key], float), key
    return payload


# 1 + 2 — movimentos anteriores ao mês: fora dos totais mensais, dentro do saldo.
def test_previous_month_excluded_from_monthly_totals_but_kept_in_balance(db_session, freeze):
    freeze(datetime(2026, 1, 10, 12, 0, 0))
    _add(db_session, "credit", "5000.00", datetime(2025, 12, 20, 12, 0, 0))
    _add(db_session, "credit", "2000.00", datetime(2026, 1, 3, 12, 0, 0))
    _add(db_session, "debit", "400.00", datetime(2026, 1, 5, 12, 0, 0))

    f = _forecast(db_session)

    assert f["saldo_atual"] == 6600.0
    assert f["entradas_mes"] == 2000.0
    assert f["saidas_mes"] == 400.0
    # 6600 - (400 / 10) * 21 = 5760
    assert f["previsao_fim_mes"] == 5760.0
    assert f["nivel_risco"] == "ok"
    assert "conservadora" in f["analise"].lower()


def test_monthly_aggregates_isolate_users(db_session, freeze):
    freeze(datetime(2026, 1, 10, 12, 0, 0))
    _add(db_session, "credit", "1000.00", datetime(2026, 1, 2, 12, 0, 0))
    _add(db_session, "debit", "100.00", datetime(2026, 1, 5, 12, 0, 0))
    _add(db_session, "credit", "9999.00", datetime(2026, 1, 3, 12, 0, 0), user_id=2)
    _add(db_session, "debit", "999.00", datetime(2026, 1, 4, 12, 0, 0), user_id=2)

    f = _forecast(db_session)

    assert f["saldo_atual"] == 900.0
    assert f["entradas_mes"] == 1000.0
    assert f["saidas_mes"] == 100.0
    assert f["previsao_fim_mes"] == 690.0


# 4 — sem histórico.
def test_no_history_is_unavailable(db_session, freeze):
    freeze(datetime(2026, 1, 10, 12, 0, 0))

    f = _forecast(db_session)

    assert f["nivel_risco"] == "indisponivel"
    for key in NUMERIC_KEYS:
        assert f[key] == 0.0
    assert "histórico" in f["analise"].lower()


# 5 — sem movimentação no mês, com saldo anterior: não é estabilidade.
def test_no_movement_in_month_with_previous_balance_is_not_stability(db_session, freeze):
    freeze(datetime(2026, 1, 10, 12, 0, 0))
    _add(db_session, "credit", "1000.00", datetime(2025, 12, 15, 12, 0, 0))
    _add(db_session, "debit", "200.00", datetime(2025, 12, 20, 12, 0, 0))

    f = _forecast(db_session)

    assert f["saldo_atual"] == 800.0
    assert f["entradas_mes"] == 0.0
    assert f["saidas_mes"] == 0.0
    assert f["previsao_fim_mes"] == 800.0
    assert f["nivel_risco"] == "indisponivel"
    analise = f["analise"].lower()
    assert "não há movimentações pix no mês" in analise
    assert "não indica estabilidade" in analise


# Os quatro casos devem ser distinguíveis entre si.
def test_no_history_no_month_movement_and_error_have_distinct_analysis(db_session, freeze):
    freeze(datetime(2026, 1, 10, 12, 0, 0))
    sem_historico = _forecast(db_session)["analise"]

    _add(db_session, "credit", "10.00", datetime(2025, 12, 15, 12, 0, 0))
    sem_mov_mes = _forecast(db_session)["analise"]

    class _ExplodingDb:
        def query(self, *a, **k):
            raise RuntimeError("boom")

    erro = _forecast(_ExplodingDb())["analise"]

    assert len({sem_historico, sem_mov_mes, erro}) == 3


# 6 — zero monetário legítimo (último dia, saldo zerado): número, não indisponível.
def test_legitimate_zero_is_a_real_projection(db_session, freeze):
    freeze(datetime(2026, 1, 31, 15, 0, 0))
    _add(db_session, "credit", "100.00", datetime(2026, 1, 5, 12, 0, 0))
    _add(db_session, "debit", "100.00", datetime(2026, 1, 20, 12, 0, 0))

    f = _forecast(db_session)

    assert f["saldo_atual"] == 0.0
    assert f["entradas_mes"] == 100.0
    assert f["saidas_mes"] == 100.0
    assert f["previsao_fim_mes"] == 0.0
    assert f["nivel_risco"] == "atencao"


# 7 — fronteira do mês em America/Sao_Paulo (UTC-3).
def test_month_boundary_uses_sao_paulo_calendar_end_of_month(db_session, freeze):
    # 2026-02-01 02:00 UTC == 2026-01-31 23:00 em São Paulo -> ainda janeiro.
    freeze(datetime(2026, 2, 1, 2, 0, 0))
    # 2026-01-01 02:00 UTC == 2025-12-31 23:00 SP -> dezembro (fora do mês).
    _add(db_session, "credit", "500.00", datetime(2026, 1, 1, 2, 0, 0))
    # 2026-01-01 03:00 UTC == 2026-01-01 00:00 SP -> janeiro.
    _add(db_session, "credit", "1000.00", datetime(2026, 1, 1, 3, 0, 0))
    # 2026-02-01 01:00 UTC == 2026-01-31 22:00 SP -> janeiro.
    _add(db_session, "debit", "300.00", datetime(2026, 2, 1, 1, 0, 0))

    f = _forecast(db_session)

    assert f["saldo_atual"] == 1200.0
    assert f["entradas_mes"] == 1000.0
    assert f["saidas_mes"] == 300.0
    # Dia 31 de 31 em SP: nenhum dia restante -> previsão = saldo.
    assert f["previsao_fim_mes"] == 1200.0


def test_month_boundary_uses_sao_paulo_calendar_start_of_month(db_session, freeze):
    # 2026-02-01 03:30 UTC == 2026-02-01 00:30 em São Paulo -> fevereiro.
    freeze(datetime(2026, 2, 1, 3, 30, 0))
    # 2026-02-01 02:59 UTC == 2026-01-31 23:59 SP -> janeiro (fora).
    _add(db_session, "debit", "300.00", datetime(2026, 2, 1, 2, 59, 0))
    _add(db_session, "credit", "1000.00", datetime(2026, 1, 15, 12, 0, 0))
    # 2026-02-01 03:10 UTC == 2026-02-01 00:10 SP -> fevereiro.
    _add(db_session, "debit", "28.00", datetime(2026, 2, 1, 3, 10, 0))

    f = _forecast(db_session)

    assert f["saldo_atual"] == 672.0
    assert f["entradas_mes"] == 0.0
    assert f["saidas_mes"] == 28.0
    # 672 - (28 / 1) * 27 = -84 -> alerta
    assert f["previsao_fim_mes"] == -84.0
    assert f["nivel_risco"] == "alerta"


# 8 — último dia do mês.
def test_last_day_of_month_projects_current_balance(db_session, freeze):
    freeze(datetime(2026, 1, 31, 15, 0, 0))
    _add(db_session, "credit", "1000.00", datetime(2026, 1, 2, 12, 0, 0))
    _add(db_session, "debit", "310.00", datetime(2026, 1, 30, 12, 0, 0))

    f = _forecast(db_session)

    assert f["saldo_atual"] == 690.0
    assert f["previsao_fim_mes"] == 690.0
    assert f["nivel_risco"] == "ok"


# 9 — primeiro dia do mês.
def test_first_day_of_month(db_session, freeze):
    freeze(datetime(2026, 2, 1, 15, 0, 0))
    _add(db_session, "credit", "1000.00", datetime(2026, 2, 1, 12, 0, 0))
    _add(db_session, "debit", "28.00", datetime(2026, 2, 1, 13, 0, 0))

    f = _forecast(db_session)

    assert f["saldo_atual"] == 972.0
    assert f["entradas_mes"] == 1000.0
    assert f["saidas_mes"] == 28.0
    # 972 - (28 / 1) * 27 = 216 >= 20% de 1000 -> ok
    assert f["previsao_fim_mes"] == 216.0
    assert f["nivel_risco"] == "ok"


# 10 — fevereiro em ano bissexto e não bissexto.
@pytest.mark.parametrize(
    "ano, esperado",
    [
        (2028, 710.0),  # bissexto: 29 dias -> 19 restantes -> 900 - 10*19
        (2027, 720.0),  # comum: 28 dias -> 18 restantes -> 900 - 10*18
    ],
)
def test_february_leap_and_common_year(db_session, freeze, ano, esperado):
    freeze(datetime(ano, 2, 10, 15, 0, 0))
    _add(db_session, "credit", "1000.00", datetime(ano, 2, 2, 12, 0, 0))
    _add(db_session, "debit", "100.00", datetime(ano, 2, 5, 12, 0, 0))

    f = _forecast(db_session)

    assert f["saldo_atual"] == 900.0
    assert f["previsao_fim_mes"] == esperado


# Limiares de risco preservados com a nova fórmula.
@pytest.mark.parametrize(
    "debito, esperado_previsao, esperado_risco",
    [
        # 1000 - d ; média d/10 ; 21 restantes
        ("100.00", 690.0, "ok"),         # >= 200 (20% de 1000)
        ("200.00", 380.0, "ok"),
        ("300.00", 70.0, "atencao"),     # >= 0, < 200
        ("320.00", 8.0, "atencao"),
        ("350.00", -85.0, "alerta"),     # >= -200
        ("400.00", -240.0, "critico"),   # < -200
    ],
)
def test_risk_thresholds_with_conservative_formula(
    db_session, freeze, debito, esperado_previsao, esperado_risco
):
    freeze(datetime(2026, 1, 10, 12, 0, 0))
    _add(db_session, "credit", "1000.00", datetime(2026, 1, 2, 12, 0, 0))
    _add(db_session, "debit", debito, datetime(2026, 1, 5, 12, 0, 0))

    f = _forecast(db_session)

    assert f["previsao_fim_mes"] == pytest.approx(esperado_previsao)
    assert f["nivel_risco"] == esperado_risco


def test_projection_uses_decimal_rounding(db_session, freeze):
    # 3 dias decorridos, 28 restantes: 100 - (10/3)*28 = 6.666... -> 6.67
    freeze(datetime(2026, 1, 3, 12, 0, 0))
    _add(db_session, "credit", "100.00", datetime(2026, 1, 1, 12, 0, 0))
    _add(db_session, "debit", "0.10", datetime(2026, 1, 2, 12, 0, 0))
    _add(db_session, "debit", "9.90", datetime(2026, 1, 2, 13, 0, 0))

    f = _forecast(db_session)

    assert f["saldo_atual"] == 90.0
    assert f["saidas_mes"] == 10.0
    # 90 - (10 / 3) * 28 = -3.333... -> -3.33
    assert f["previsao_fim_mes"] == -3.33
    assert f["nivel_risco"] == "alerta"


# AG-12.5.6.2.1 — datas futuras dentro do mês ficam fora do agregado mensal.
def test_future_dated_rows_within_month_excluded_from_monthly_aggregates(db_session, freeze):
    freeze(datetime(2026, 1, 10, 12, 0, 0))
    _add(db_session, "credit", "1000.00", datetime(2026, 1, 2, 12, 0, 0))
    _add(db_session, "debit", "100.00", datetime(2026, 1, 5, 12, 0, 0))
    _add(db_session, "debit", "500.00", datetime(2026, 1, 20, 12, 0, 0))  # futuro

    f = _forecast(db_session)

    # Saldo acumulado oficial preservado (soma integral do ledger).
    assert f["saldo_atual"] == 400.0
    assert f["entradas_mes"] == 1000.0
    assert f["saidas_mes"] == 100.0
    # 400 - (100 / 10) * 21 = 190 < 200 (20% de 1000) -> atencao
    assert f["previsao_fim_mes"] == 190.0
    assert f["nivel_risco"] == "atencao"


def test_only_future_dated_rows_in_month_is_unavailable(db_session, freeze):
    freeze(datetime(2026, 1, 10, 12, 0, 0))
    _add(db_session, "credit", "1000.00", datetime(2025, 12, 15, 12, 0, 0))
    _add(db_session, "debit", "300.00", datetime(2026, 1, 25, 12, 0, 0))  # futuro

    f = _forecast(db_session)

    assert f["saldo_atual"] == 700.0
    assert f["entradas_mes"] == 0.0
    assert f["saidas_mes"] == 0.0
    assert f["previsao_fim_mes"] == 700.0
    assert f["nivel_risco"] == "indisponivel"
