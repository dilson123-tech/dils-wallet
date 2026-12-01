"""
AG-12.2 — precisão monetária persistida.

Transaction.valor e Account.balance passam a NUMERIC(14,2); send_pix deixa
de converter `valor` para float na persistência.

Parte 1 (sempre roda): SQLite em memória, exclusivo deste arquivo.
Parte 2 (opcional): PostgreSQL efêmero, com o MESMO guard fail-closed de
test_pix_send_concurrency_postgres.py — só lê
PIX_CONCURRENCY_TEST_DATABASE_URL (nunca DATABASE_URL). Ausente => skip;
fora do allowlist exato => fail antes de qualquer conexão.
"""
import importlib.util
import json
import os
import pathlib
import uuid
from datetime import datetime
from decimal import Decimal
from types import SimpleNamespace
from sqlalchemy.engine import make_url
from sqlalchemy.pool import NullPool

os.environ.setdefault("SECRET_KEY", "money-precision-test-secret")
os.environ.setdefault("JWT_SECRET", os.environ["SECRET_KEY"])

import pytest
import sqlalchemy as sa
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
from sqlalchemy import create_engine
from sqlalchemy import event
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models.account import Account
from app.models.idempotency import IdempotencyKey
from app.models.pix_ledger import PixLedger
from app.models.transaction import Transaction
from app.services.pix_service import _get_user_balance, round_pix_money, send_pix

_MIGRATION_PATH = (
    pathlib.Path(__file__).resolve().parents[1]
    / "migrations"
    / "versions"
    / "a7c4e2b91d35_money_numeric_transactions_accounts.py"
)


def _load_migration():
    spec = importlib.util.spec_from_file_location("ag122_migration", _MIGRATION_PATH)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


# ----------------------------------------------------------------------
# Parte 1 — SQLite
# ----------------------------------------------------------------------
@pytest.fixture()
def db():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    session = sessionmaker(bind=engine)()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


def _fund(db, user_id, amount):
    db.add(PixLedger(user_id=user_id, kind="credit", amount=Decimal(amount)))
    db.commit()


def _send(db, user_id, valor, key, chave="dest@x", descricao="PIX"):
    return send_pix(db, user_id=user_id, valor=Decimal(valor), chave_pix=chave,
                    descricao=descricao, idempotency_key=key)


def _reread_tx(db, tx_id):
    db.expire_all()
    return db.query(Transaction).filter_by(id=tx_id).one()


def test_column_types_are_numeric_14_2():
    for col in (Transaction.__table__.c.valor, Account.__table__.c.balance):
        assert isinstance(col.type, sa.Numeric)
        assert not isinstance(col.type, sa.Float)
        assert (col.type.precision, col.type.scale) == (14, 2)
    assert Transaction.__table__.c.valor.nullable is False
    default = Account.__table__.c.balance.default.arg
    assert isinstance(default, Decimal) and default == Decimal("0.00")


def test_transaction_valor_exact_decimal_roundtrip(db):
    for raw in ("10.10", "0.10", "0.01", "999999999999.99"):
        tx = Transaction(user_id=1, tipo="saida", valor=Decimal(raw), referencia="r")
        db.add(tx)
        db.commit()
        got = _reread_tx(db, tx.id).valor
        assert isinstance(got, Decimal)
        assert got == Decimal(raw)
        assert str(got) == raw


def test_account_balance_default_and_roundtrip(db):
    acc = Account(owner="o")
    db.add(acc)
    db.commit()
    db.expire_all()
    acc = db.query(Account).one()
    assert isinstance(acc.balance, Decimal) and acc.balance == Decimal("0.00")
    acc.balance = Decimal("123.45")
    db.commit()
    db.expire_all()
    assert db.query(Account).one().balance == Decimal("123.45")


def test_send_pix_persists_exact_decimal_and_matches_ledger(db):
    _fund(db, 1, "100.00")
    tx = _send(db, 1, "10.10", "k-exact")
    assert isinstance(tx.valor, Decimal) and tx.valor == Decimal("10.10")

    stored = _reread_tx(db, tx.id)
    ledger = db.query(PixLedger).filter_by(ref_tx_id=tx.id).one()
    assert stored.valor == Decimal("10.10")
    assert stored.valor == ledger.amount
    assert _get_user_balance(db, 1) == Decimal("89.90")


def test_point_one_plus_point_two_is_exact(db):
    _fund(db, 1, "1.00")
    t1 = _send(db, 1, "0.10", "k-01")
    t2 = _send(db, 1, "0.20", "k-02")
    total = _reread_tx(db, t1.id).valor + _reread_tx(db, t2.id).valor
    assert total == Decimal("0.30")
    assert float(0.1) + float(0.2) != 0.3  # sanidade: o problema que evitamos
    assert _get_user_balance(db, 1) == Decimal("0.70")


@pytest.mark.parametrize(
    "raw, expected",
    [("10.005", "10.01"), ("10.004", "10.00"), ("0.015", "0.02"), ("2.675", "2.68")],
)
def test_half_up_rounding_is_persisted(db, raw, expected):
    assert round_pix_money(Decimal(raw)) == Decimal(expected)
    _fund(db, 1, "100.00")
    tx = _send(db, 1, raw, f"k-{raw}")
    stored = _reread_tx(db, tx.id)
    ledger = db.query(PixLedger).filter_by(ref_tx_id=tx.id).one()
    assert stored.valor == Decimal(expected) == ledger.amount


def test_monetary_upper_limit_persists_exactly(db):
    top = Decimal("999999999999.99")
    _fund(db, 1, top)
    tx = _send(db, 1, top, "k-top")
    assert _reread_tx(db, tx.id).valor == top
    assert _get_user_balance(db, 1) == Decimal("0.00")


def test_insufficient_balance_persists_nothing(db):
    _fund(db, 1, "0.29")
    with pytest.raises(ValueError, match="Saldo insuficiente"):
        _send(db, 1, "0.30", "k-ins")
    db.rollback()
    assert db.query(Transaction).count() == 0
    assert _get_user_balance(db, 1) == Decimal("0.29")


def test_idempotent_replay_keeps_string_contract_and_no_duplicate(db):
    _fund(db, 1, "50.00")
    tx = _send(db, 1, "10.005", "k-rep")
    replay = _send(db, 1, "10.005", "k-rep")
    assert replay["id"] == tx.id
    assert replay["valor"] == "10.01"
    assert replay["valor_liquido"] == "10.01"
    assert replay["taxa_valor"] == "0.00"
    assert replay["taxa_percentual"] == "0.0000"
    assert db.query(Transaction).count() == 1
    assert db.query(PixLedger).filter_by(kind="debit").count() == 1
    for row in db.query(IdempotencyKey).all():
        payload = json.loads(row.response_json)
        assert all(isinstance(payload[k], str) for k in ("valor", "taxa_valor", "valor_liquido"))

    conflict = _send(db, 1, "10.02", "k-rep")
    assert isinstance(conflict, dict) and conflict.get("status") != "success"
    assert _get_user_balance(db, 1) == Decimal("39.99")


def test_ai_rows_to_dicts_contract_stays_float(db):
    from app.api.v1.routes.ai import _rows_to_dicts

    tx = Transaction(user_id=1, tipo="saida", valor=Decimal("10.10"), referencia="r",
                     criado_em=datetime(2026, 1, 1))
    db.add(tx)
    db.commit()
    out = _rows_to_dicts([_reread_tx(db, tx.id)])
    assert out[0]["valor"] == 10.1 and type(out[0]["valor"]) is float
    json.dumps(out)  # serializável


def test_pix_list_contract_stays_float(db):
    from app.api.v1.routes import pix

    _fund(db, 7, "20.00")
    _send(db, 7, "0.10", "k-list")
    resp = pix.get_list(limit=10, current_user=SimpleNamespace(id=7), db=db)
    body = json.loads(resp.body)
    debit = next(r for r in body if r["tipo"] == "saida")
    assert debit["valor"] == 0.1 and type(debit["valor"]) is float
    assert debit["valor_liquido"] == 0.1


def test_pix_send_response_schema_accepts_decimal(db):
    from app.schemas.pix_send import PixSendResponse

    _fund(db, 1, "5.00")
    tx = _send(db, 1, "1.10", "k-schema")
    fields = PixSendResponse.model_fields if hasattr(PixSendResponse, "model_fields") else PixSendResponse.__fields__
    data = {k: getattr(tx, k) for k in fields if hasattr(tx, k)}
    model = PixSendResponse(**data, status="success")  # como a rota /send monta
    assert model.valor == Decimal("1.10")
    body = json.loads(model.model_dump_json())
    assert body["valor"] == "1.10" and body["valor_liquido"] == "1.10"
    assert body["taxa_valor"] == "0.00" and body["taxa_percentual"] == "0.0000"


def test_migration_is_noop_on_non_postgres_dialect():
    """Fora do PostgreSQL a migração não altera nada (SQLite: tipo é afinidade)."""
    mod = _load_migration()
    assert mod.down_revision == "e3b7d1f04a92"
    engine = create_engine("sqlite:///:memory:")
    with engine.begin() as conn:
        conn.exec_driver_sql("CREATE TABLE transactions (id INTEGER PRIMARY KEY, valor FLOAT)")
        conn.exec_driver_sql("INSERT INTO transactions (valor) VALUES (0.30000000000000004)")
    with engine.connect() as conn:
        before = conn.exec_driver_sql("SELECT sql FROM sqlite_master WHERE name='transactions'").scalar()
        ctx = MigrationContext.configure(conn)
        with Operations.context(ctx):
            mod.upgrade()
            mod.downgrade()
        after = conn.exec_driver_sql("SELECT sql FROM sqlite_master WHERE name='transactions'").scalar()
        assert before == after
        assert conn.exec_driver_sql("SELECT valor FROM transactions").scalar() == 0.30000000000000004
    engine.dispose()


# ----------------------------------------------------------------------
# Parte 2 — PostgreSQL efêmero (guard fail-closed)
# ----------------------------------------------------------------------
_ENV_VAR = "PIX_CONCURRENCY_TEST_DATABASE_URL"
_AUTH_VAR = "AG1231_ALLOW_DISPOSABLE_PG"
_AUTH_VALUE = "mission:AG-12.3.1"
_ALLOWED_DATABASE = "auratest_ci"
_ALLOWED_USER = "auratest"
_TEST_SCHEMA = f"money_precision_{uuid.uuid4().hex}"
_SCHEMA_MARKER = f"aurea-disposable-test-schema:money-precision:{uuid.uuid4().hex}"
_FORBIDDEN_PG_ENV = ("PGHOSTADDR", "PGSERVICE", "PGSERVICEFILE")


def _require_test_database_url() -> str:
    raw = os.environ.get(_ENV_VAR)
    if not raw:
        pytest.skip(f"{_ENV_VAR} não definida — testes PostgreSQL pulados.")
    if os.environ.get(_AUTH_VAR) != _AUTH_VALUE:
        pytest.fail(f"Autorização explícita ausente/incorreta em {_AUTH_VAR}.")
    if any(os.environ.get(n) for n in _FORBIDDEN_PG_ENV):
        pytest.fail("Variável PG* pode desviar a conexão; recusando antes de conectar.")
    try:
        p = make_url(raw)
    except Exception:
        pytest.fail("URL PostgreSQL inválida; recusando antes de conectar.")
    ok = (
        p.drivername in {"postgresql", "postgresql+psycopg2"}
        and p.host == "127.0.0.1"
        and p.port == 55432
        and p.database == _ALLOWED_DATABASE
        and p.username == _ALLOWED_USER
        and not p.query
    )
    if not ok:
        pytest.fail(f"{_ENV_VAR} fora do allowlist do banco efêmero; abortando antes de conectar.")
    return raw


def _validate_connection(conn, *, marker_required=False):
    facts = conn.execute(sa.text("SELECT current_database(), current_user, current_schema(), pg_is_in_recovery(), inet_server_port()")).one()
    if tuple(facts) != (_ALLOWED_DATABASE, _ALLOWED_USER, _TEST_SCHEMA, False, 5432):
        raise RuntimeError(f"Identidade PostgreSQL incompatível: {tuple(facts)!r}")
    marker = conn.execute(sa.text("SELECT obj_description(to_regnamespace(:s), 'pg_namespace')"), {"s": _TEST_SCHEMA}).scalar_one_or_none()
    if marker_required and marker != _SCHEMA_MARKER:
        raise RuntimeError("Marcador do schema ausente ou incompatível.")
    if not marker_required and marker is not None:
        raise RuntimeError("Colisão de schema: schema aleatório já existia.")


def test_pg_guard_requires_explicit_disposable_authorization(monkeypatch):
    monkeypatch.delenv(_AUTH_VAR, raising=False)
    monkeypatch.setenv(_ENV_VAR, "postgresql://auratest:pw@127.0.0.1:55432/auratest_ci")
    with pytest.raises(pytest.fail.Exception, match="Autorização explícita"):
        _require_test_database_url()


@pytest.mark.parametrize("raw", [
    "postgresql://other:pw@127.0.0.1:55432/auratest_ci",
    "postgresql://auratest:pw@127.0.0.1:55432/other_db",
    "postgresql://auratest:pw@127.0.0.1:5442/auratest_ci",
    "postgresql://auratest:pw@127.0.0.1:55432/auratest_ci?host=elsewhere",
])
def test_pg_guard_rejects_incompatible_url(monkeypatch, raw):
    monkeypatch.setenv(_AUTH_VAR, _AUTH_VALUE)
    monkeypatch.setenv(_ENV_VAR, raw)
    with pytest.raises(pytest.fail.Exception, match="fora do allowlist"):
        _require_test_database_url()


def test_pg_guard_rejects_bad_server_identity():
    class Fake:
        def execute(self, *_args, **_kwargs):
            return SimpleNamespace(one=lambda: ("other_db", _ALLOWED_USER, _TEST_SCHEMA, False, 5432))
    with pytest.raises(RuntimeError, match="Identidade"):
        _validate_connection(Fake(), marker_required=True)


@pytest.mark.parametrize("marker", [None, "foreign-marker"])
def test_pg_guard_rejects_missing_or_foreign_schema_marker(marker):
    class Fake:
        def __init__(self): self.calls = 0
        def execute(self, *_args, **_kwargs):
            self.calls += 1
            return SimpleNamespace(one=lambda: (_ALLOWED_DATABASE, _ALLOWED_USER, _TEST_SCHEMA, False, 5432),
                                   scalar_one_or_none=lambda: marker)
    with pytest.raises(RuntimeError, match="Marcador"):
        _validate_connection(Fake(), marker_required=True)


@pytest.fixture()
def pg_engine():
    raw = _require_test_database_url()
    eng = create_engine(raw, poolclass=NullPool, connect_args={"options": f"-csearch_path={_TEST_SCHEMA}"})
    from app.models.user_main import User
    created = False
    public_tables_before = None
    with eng.connect() as conn:
        head = conn.execute(sa.text("SELECT current_database(), current_user, pg_is_in_recovery(), inet_server_port()")).one()
        if tuple(head) != (_ALLOWED_DATABASE, _ALLOWED_USER, False, 5432):
            pytest.fail(f"Identidade efetiva do PostgreSQL incompatível: {tuple(head)!r}")
        public_tables_before = frozenset(conn.execute(sa.text("SELECT tablename FROM pg_tables WHERE schemaname='public'")).scalars())
        if "ag1231_sentinel" not in public_tables_before:
            pytest.fail("Sentinela pública preexistente não foi encontrada; abortando.")
        exists = conn.execute(sa.text("SELECT 1 FROM pg_namespace WHERE nspname=:s"), {"s": _TEST_SCHEMA}).first()
        if exists:
            pytest.fail("Schema exclusivo da execução já existe; abortando sem alterações.")
        conn.execute(sa.text(f'CREATE SCHEMA "{_TEST_SCHEMA}"'))
        conn.execute(sa.text(f"COMMENT ON SCHEMA \"{_TEST_SCHEMA}\" IS '{_SCHEMA_MARKER}'"))
        conn.commit()
        created = True
    @event.listens_for(eng, "connect")
    def validate_every_new_connection(dbapi_conn, _record):
        # Verifica a conexão real recém-aberta antes de qualquer uso da aplicação.
        cur = dbapi_conn.cursor()
        try:
            cur.execute("SELECT current_database(), current_user, current_schema(), pg_is_in_recovery(), inet_server_port(), obj_description(to_regnamespace(%s), 'pg_namespace')", (_TEST_SCHEMA,))
            facts = cur.fetchone()
        finally:
            cur.close()
        if tuple(facts[:5]) != (_ALLOWED_DATABASE, _ALLOWED_USER, _TEST_SCHEMA, False, 5432) or facts[5] != _SCHEMA_MARKER:
            raise RuntimeError("Nova conexão PostgreSQL não validada para este schema/executação.")
    # As ações destrutivas usam uma conexão validada, sem reconectar entre
    # validação e DDL. Nunca há fallback ao public.
    with eng.connect() as conn:
        try:
            _validate_connection(conn, marker_required=True)
            Base.metadata.drop_all(bind=conn)
            Base.metadata.create_all(bind=conn)
            conn.commit()
        except Exception:
            conn.rollback()
            raise
    s = sessionmaker(bind=eng)()
    try:  # FK real transactions.user_id
        s.add(User(id=1, email="money@test.local", hashed_password="x", role="customer"))
        s.commit()
    finally:
        s.close()
    try:
        yield eng
    finally:
        if created:
            with eng.connect() as conn:
                try:
                    _validate_connection(conn, marker_required=True)
                    Base.metadata.drop_all(bind=conn)
                    conn.commit()
                    conn.execute(sa.text(f'DROP SCHEMA "{_TEST_SCHEMA}"'))
                    conn.commit()
                    public_tables_after = frozenset(conn.execute(sa.text("SELECT tablename FROM pg_tables WHERE schemaname='public'")).scalars())
                    if public_tables_after != public_tables_before:
                        raise RuntimeError("Tabelas públicas/sentinela foram alteradas.")
                    conn.rollback()
                except Exception:
                    conn.rollback()
                    raise
        eng.dispose()


def _col_type(eng, table, column):
    with eng.connect() as c:
        return c.execute(sa.text(
            "SELECT data_type, numeric_precision, numeric_scale "
            "FROM information_schema.columns WHERE table_schema = current_schema() "
            "AND table_name=:t AND column_name=:c"
        ), {"t": table, "c": column}).one()


def _to_legacy_double(eng):
    with eng.begin() as c:
        c.execute(sa.text("ALTER TABLE transactions ALTER COLUMN valor TYPE DOUBLE PRECISION"))
        c.execute(sa.text("ALTER TABLE accounts ALTER COLUMN balance TYPE DOUBLE PRECISION"))


def _run(eng, fn_name):
    mod = _load_migration()
    with eng.connect() as conn:
        with conn.begin():
            ctx = MigrationContext.configure(conn)
            with Operations.context(ctx):
                getattr(mod, fn_name)()


def _insert_double(eng, table, column, sql_expr):
    with eng.begin() as c:
        if table == "transactions":
            c.execute(sa.text(
                f"INSERT INTO transactions (user_id, tipo, valor, referencia) "
                f"VALUES (1, 'saida', {sql_expr}, 'r')"
            ))
        else:
            c.execute(sa.text(f"INSERT INTO accounts (owner, balance) VALUES ('o', {sql_expr})"))


def test_pg_send_pix_exact_decimal(pg_engine):
    Session = sessionmaker(bind=pg_engine)
    db = Session()
    try:
        _fund(db, 1, "1.00")
        t1 = _send(db, 1, "0.10", "pg-01")
        t2 = _send(db, 1, "0.20", "pg-02")
        db.expire_all()
        v1 = db.query(Transaction).filter_by(id=t1.id).one().valor
        v2 = db.query(Transaction).filter_by(id=t2.id).one().valor
        assert v1 + v2 == Decimal("0.30")
        assert v1 == db.query(PixLedger).filter_by(ref_tx_id=t1.id).one().amount
        assert _get_user_balance(db, 1) == Decimal("0.70")
    finally:
        db.close()
    assert tuple(_col_type(pg_engine, "transactions", "valor")) == ("numeric", 14, 2)
    assert tuple(_col_type(pg_engine, "accounts", "balance")) == ("numeric", 14, 2)


def test_pg_numeric_rejects_out_of_range(pg_engine):
    with pytest.raises(sa.exc.DataError):
        _insert_double(pg_engine, "transactions", "valor", "1000000000000.00")


def test_pg_migration_upgrade_then_downgrade(pg_engine):
    _to_legacy_double(pg_engine)
    assert _col_type(pg_engine, "transactions", "valor")[0] == "double precision"
    values = ["0.1", "10.10", "-5.25", "999999999999.99", "0"]
    for v in values:
        _insert_double(pg_engine, "transactions", "valor", f"{v}::float8")
    _insert_double(pg_engine, "accounts", "balance", "123.45::float8")

    _run(pg_engine, "upgrade")
    assert tuple(_col_type(pg_engine, "transactions", "valor")) == ("numeric", 14, 2)
    assert tuple(_col_type(pg_engine, "accounts", "balance")) == ("numeric", 14, 2)
    with pg_engine.connect() as c:
        got = sorted(r[0] for r in c.execute(sa.text("SELECT valor FROM transactions")))
        bal = c.execute(sa.text("SELECT balance FROM accounts")).scalar_one()
    assert got == sorted(Decimal(v).quantize(Decimal("0.01")) for v in values)
    assert bal == Decimal("123.45")

    _run(pg_engine, "downgrade")
    assert _col_type(pg_engine, "transactions", "valor")[0] == "double precision"
    assert _col_type(pg_engine, "accounts", "balance")[0] == "double precision"


@pytest.mark.parametrize(
    "table, column, expr, counter",
    [
        ("transactions", "valor", "10.005::float8", "mais_de_2_casas"),
        ("transactions", "valor", "(0.1::float8 + 0.2::float8)", "mais_de_2_casas"),
        ("transactions", "valor", "'NaN'::float8", "nao_finitos"),
        ("transactions", "valor", "'Infinity'::float8", "nao_finitos"),
        ("transactions", "valor", "1e12::float8", "fora_limite"),
        ("accounts", "balance", "0.001::float8", "mais_de_2_casas"),
        ("accounts", "balance", "'-Infinity'::float8", "nao_finitos"),
    ],
)
def test_pg_migration_blocks_incompatible_data(pg_engine, table, column, expr, counter):
    _to_legacy_double(pg_engine)
    _insert_double(pg_engine, "transactions", "valor", "1.50::float8")  # linha válida
    _insert_double(pg_engine, table, column, expr)
    with pg_engine.connect() as c:
        before = sorted(str(r[0]) for r in c.execute(sa.text(f"SELECT {column} FROM {table}")))

    with pytest.raises(RuntimeError) as exc:
        _run(pg_engine, "upgrade")
    msg = str(exc.value)
    assert "migração abortada" in msg and f"{table}.{column}" in msg and counter in msg

    # nada alterado, nada arredondado
    assert _col_type(pg_engine, "transactions", "valor")[0] == "double precision"
    assert _col_type(pg_engine, "accounts", "balance")[0] == "double precision"
    with pg_engine.connect() as c:
        after = sorted(str(r[0]) for r in c.execute(sa.text(f"SELECT {column} FROM {table}")))
    assert after == before


def test_pg_migration_without_accounts_table(pg_engine):
    _to_legacy_double(pg_engine)
    with pg_engine.begin() as c:
        c.execute(sa.text("DROP TABLE accounts"))
    _insert_double(pg_engine, "transactions", "valor", "7.77::float8")
    _run(pg_engine, "upgrade")
    assert tuple(_col_type(pg_engine, "transactions", "valor")) == ("numeric", 14, 2)
    _run(pg_engine, "downgrade")
    assert _col_type(pg_engine, "transactions", "valor")[0] == "double precision"
