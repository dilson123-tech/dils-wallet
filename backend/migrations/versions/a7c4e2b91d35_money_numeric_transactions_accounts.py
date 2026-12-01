"""money: transactions.valor e accounts.balance -> NUMERIC(14,2)

Revision ID: a7c4e2b91d35
Revises: e3b7d1f04a92
Create Date: 2026-11-26

AG-12.2 — precisão monetária persistida.

Converte:
  - transactions.valor   DOUBLE PRECISION -> NUMERIC(14,2)
  - accounts.balance     DOUBLE PRECISION -> NUMERIC(14,2)  (só se a tabela existir)

=====================================================================
EXECUÇÃO: MANUAL, SOMENTE COM AUTORIZAÇÃO FUTURA DO PROPRIETÁRIO
=====================================================================
- Esta migração NÃO é executada por init_db, start.sh nem no startup.
- Produção hoje cria o schema via create_all; NÃO fazer `alembic stamp`
  automático. Qualquer stamp/upgrade é decisão manual do proprietário.
- Somente PostgreSQL é alterado. Em outros dialetos (ex.: SQLite de dev/
  testes, onde o tipo de coluna é só afinidade e ALTER COLUMN TYPE não
  existe) a migração é NO-OP explícito: não altera nada e não arredonda nada.

Pré-check (somente leitura; rodar antes, na janela de manutenção):

    SET extra_float_digits = 1;   -- padrão no PG >= 12: texto = round-trip exato
    SELECT
      count(*) FILTER (WHERE valor::text IN ('NaN','Infinity','-Infinity'))  AS nao_finitos,
      count(*) FILTER (WHERE valor::text NOT IN ('NaN','Infinity','-Infinity')
                         AND abs((valor::text)::numeric) >= 1000000000000)    AS fora_limite,
      count(*) FILTER (WHERE valor::text NOT IN ('NaN','Infinity','-Infinity')
                         AND (valor::text)::numeric
                             <> round((valor::text)::numeric, 2))             AS mais_de_2_casas
    FROM transactions;
    -- idem para accounts.balance (se a tabela existir)

  Todos os contadores devem ser 0. Caso contrário a migração ABORTA
  (RuntimeError) e nada é alterado. Dados incompatíveis NUNCA são
  arredondados silenciosamente: a correção é decisão humana, fora daqui.

  A checagem usa a representação textual round-trip do double (shortest
  exact, extra_float_digits=1), então um valor como 0.30000000000000004
  é corretamente rejeitado como "mais de 2 casas".

Backup obrigatório antes:

    pg_dump --format=custom --table=transactions --table=accounts \
            --file=pre_ag122_money_numeric.dump "$DATABASE_URL"

Janela de manutenção / riscos:
  - ALTER COLUMN TYPE reescreve a tabela e segura ACCESS EXCLUSIVE lock
    durante toda a migração (leitura e escrita bloqueadas). Fazer em
    janela de manutenção com envio de PIX desabilitado.
  - lock_timeout local de 10s: se não conseguir o lock, aborta sem alterar.
  - Tempo proporcional ao tamanho da tabela; medir antes em cópia.
  - Tabelas são travadas ANTES da validação, então nenhuma escrita entra
    entre o check e o ALTER.

Downgrade:
  - Volta para DOUBLE PRECISION. ATENÇÃO: double precision NÃO garante
    representação decimal exata (ex.: 0.10 vira 0.1000000000000000055...
    em binário). O downgrade reintroduz o problema que esta migração
    corrige; usar só como rollback emergencial.
"""

from typing import Sequence, Union

import logging

from alembic import op
import sqlalchemy as sa

log = logging.getLogger("alembic.runtime.migration")


revision: str = "a7c4e2b91d35"
down_revision: Union[str, Sequence[str], None] = "e3b7d1f04a92"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# NUMERIC(14,2): |x| < 10^12
_MONEY_ABS_LIMIT = "1000000000000"
_NON_FINITE = "('NaN', 'Infinity', '-Infinity')"

# (tabela, coluna, obrigatória)
_TARGETS = (
    ("transactions", "valor", True),
    ("accounts", "balance", False),
)


def _is_postgres(bind) -> bool:
    if bind.dialect.name == "postgresql":
        return True
    log.warning(
        "AG-12.2: dialeto %s não é PostgreSQL; migração de precisão monetária "
        "é NO-OP (nada foi alterado).",
        bind.dialect.name,
    )
    return False


def _existing_targets(bind):
    insp = sa.inspect(bind)
    found = []
    for table, column, required in _TARGETS:
        if not insp.has_table(table):
            if required:
                raise RuntimeError(
                    f"AG-12.2: tabela obrigatória '{table}' não existe. Nada foi alterado."
                )
            continue
        cols = {c["name"] for c in insp.get_columns(table)}
        if column not in cols:
            raise RuntimeError(
                f"AG-12.2: coluna '{table}.{column}' não existe. Nada foi alterado."
            )
        found.append((table, column))
    return found


def _incompatible_counts(bind, table: str, column: str) -> dict:
    txt = f"{column}::text"
    finite = f"{column} IS NOT NULL AND {txt} NOT IN {_NON_FINITE}"
    num = f"({txt})::numeric"
    row = bind.execute(
        sa.text(
            f"""
            SELECT
              count(*) FILTER (WHERE {column} IS NOT NULL AND {txt} IN {_NON_FINITE})
                AS nao_finitos,
              count(*) FILTER (WHERE {finite} AND abs({num}) >= {_MONEY_ABS_LIMIT})
                AS fora_limite,
              count(*) FILTER (WHERE {finite} AND {num} <> round({num}, 2))
                AS mais_de_2_casas
            FROM {table}
            """
        )
    ).mappings().one()
    return {k: int(v) for k, v in row.items()}


def upgrade() -> None:
    bind = op.get_bind()
    if not _is_postgres(bind):
        return

    targets = _existing_targets(bind)

    # Representação textual round-trip exata do double (padrão PG >= 12).
    op.execute("SET LOCAL extra_float_digits = 1")
    op.execute("SET LOCAL lock_timeout = '10s'")

    # Trava antes de validar: nenhuma escrita entre o check e o ALTER.
    for table, _ in targets:
        op.execute(f"LOCK TABLE {table} IN ACCESS EXCLUSIVE MODE")

    problems = {}
    for table, column in targets:
        counts = _incompatible_counts(bind, table, column)
        if any(counts.values()):
            problems[f"{table}.{column}"] = counts

    if problems:
        raise RuntimeError(
            "AG-12.2: dados incompatíveis com NUMERIC(14,2); migração abortada, "
            f"nada foi alterado e nada foi arredondado: {problems}"
        )

    for table, column in targets:
        # Validação acima garante que o texto round-trip tem <= 2 casas e
        # cabe em (14,2): o cast é exato, sem arredondamento.
        op.execute(
            f"ALTER TABLE {table} ALTER COLUMN {column} "
            f"TYPE NUMERIC(14,2) USING ({column}::text)::numeric(14,2)"
        )


def downgrade() -> None:
    # ATENÇÃO: DOUBLE PRECISION não garante representação decimal exata.
    bind = op.get_bind()
    if not _is_postgres(bind):
        return

    targets = _existing_targets(bind)
    op.execute("SET LOCAL lock_timeout = '10s'")
    for table, column in targets:
        op.execute(
            f"ALTER TABLE {table} ALTER COLUMN {column} "
            f"TYPE DOUBLE PRECISION USING {column}::double precision"
        )
