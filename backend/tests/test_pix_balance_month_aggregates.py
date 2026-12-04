"""
GET /api/v1/pix/balance — entradas_mes / saidas_mes (AG-12.5.6.2).

Campos adicionados de forma compatível: saldo, source e ultimos_7d seguem
inalterados; entradas_mes / saidas_mes consideram somente o mês civil em
America/Sao_Paulo. O "agora" é congelado via pix.datetime.utcnow.
"""
from datetime import datetime
from decimal import Decimal
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models.pix_ledger import PixLedger
from app.api.v1.routes import pix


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


def _balance(db, uid=1):
    return pix.get_balance(db=db, current_user=SimpleNamespace(id=uid))


def test_balance_keeps_existing_keys_and_adds_month_aggregates(db_session, freeze):
    freeze(datetime(2026, 1, 10, 12, 0, 0))
    _add(db_session, "credit", "1000.00", datetime(2026, 1, 2, 12, 0, 0))

    body = _balance(db_session)

    assert set(body) == {"saldo", "source", "ultimos_7d", "entradas_mes", "saidas_mes"}
    assert body["source"] == "real"
    assert isinstance(body["ultimos_7d"], list)
    for key in ("saldo", "entradas_mes", "saidas_mes"):
        assert isinstance(body[key], float), key


def test_previous_month_excluded_from_month_totals_but_kept_in_saldo(db_session, freeze):
    freeze(datetime(2026, 1, 10, 12, 0, 0))
    _add(db_session, "credit", "5000.00", datetime(2025, 12, 20, 12, 0, 0))
    _add(db_session, "debit", "150.00", datetime(2025, 12, 22, 12, 0, 0))
    _add(db_session, "credit", "2000.00", datetime(2026, 1, 3, 12, 0, 0))
    _add(db_session, "debit", "400.00", datetime(2026, 1, 5, 12, 0, 0))

    body = _balance(db_session)

    assert body["saldo"] == 6450.0
    assert body["entradas_mes"] == 2000.0
    assert body["saidas_mes"] == 400.0


def test_month_aggregates_isolate_users(db_session, freeze):
    freeze(datetime(2026, 1, 10, 12, 0, 0))
    _add(db_session, "credit", "300.00", datetime(2026, 1, 2, 12, 0, 0))
    _add(db_session, "credit", "9999.00", datetime(2026, 1, 2, 12, 0, 0), user_id=2)
    _add(db_session, "debit", "777.00", datetime(2026, 1, 3, 12, 0, 0), user_id=2)

    body = _balance(db_session)

    assert body["saldo"] == 300.0
    assert body["entradas_mes"] == 300.0
    assert body["saidas_mes"] == 0.0


def test_no_history_returns_zeros(db_session, freeze):
    freeze(datetime(2026, 1, 10, 12, 0, 0))

    body = _balance(db_session)

    assert body["saldo"] == 0.0
    assert body["entradas_mes"] == 0.0
    assert body["saidas_mes"] == 0.0
    assert body["source"] == "real"


def test_month_boundary_uses_sao_paulo_calendar(db_session, freeze):
    # 2026-02-01 02:00 UTC == 2026-01-31 23:00 em São Paulo -> janeiro.
    freeze(datetime(2026, 2, 1, 2, 0, 0))
    _add(db_session, "credit", "500.00", datetime(2026, 1, 1, 2, 0, 0))   # dez/SP
    _add(db_session, "credit", "1000.00", datetime(2026, 1, 1, 3, 0, 0))  # jan/SP
    _add(db_session, "debit", "300.00", datetime(2026, 2, 1, 1, 0, 0))    # jan/SP

    body = _balance(db_session)

    assert body["saldo"] == 1200.0
    assert body["entradas_mes"] == 1000.0
    assert body["saidas_mes"] == 300.0

    # 2026-02-01 03:30 UTC == 2026-02-01 00:30 em São Paulo -> fevereiro.
    freeze(datetime(2026, 2, 1, 3, 30, 0))

    body = _balance(db_session)

    assert body["saldo"] == 1200.0
    assert body["entradas_mes"] == 0.0
    assert body["saidas_mes"] == 0.0


def test_balance_error_still_returns_503(freeze):
    class _ExplodingDb:
        def query(self, *a, **k):
            raise RuntimeError("boom")

    with pytest.raises(HTTPException) as exc_info:
        _balance(_ExplodingDb())

    assert exc_info.value.status_code == 503


def test_future_dated_rows_within_month_excluded_from_month_totals_but_kept_in_saldo(
    db_session, freeze
):
    # AG-12.5.6.2.1: o agregado mensal vai do início do mês (SP) até "agora";
    # registro com data futura dentro do mês não entra em entradas/saídas do
    # mês, mas o saldo acumulado oficial (soma integral do ledger) é mantido.
    freeze(datetime(2026, 1, 10, 12, 0, 0))
    _add(db_session, "credit", "1000.00", datetime(2026, 1, 2, 12, 0, 0))
    _add(db_session, "debit", "100.00", datetime(2026, 1, 10, 12, 0, 0))   # == agora
    _add(db_session, "credit", "700.00", datetime(2026, 1, 10, 12, 0, 1))  # futuro
    _add(db_session, "debit", "500.00", datetime(2026, 1, 20, 12, 0, 0))   # futuro

    body = _balance(db_session)

    assert body["saldo"] == 1100.0
    assert body["entradas_mes"] == 1000.0
    assert body["saidas_mes"] == 100.0
