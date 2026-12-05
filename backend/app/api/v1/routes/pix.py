import logging
logger = logging.getLogger("aurea.pix")
from app.core.rate_limit import limiter
from datetime import datetime, date, timedelta
import calendar
from decimal import Decimal
from datetime import timezone
from zoneinfo import ZoneInfo
from fastapi.responses import JSONResponse
from fastapi.encoders import jsonable_encoder
from fastapi import Request, APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.pix_transaction import PixTransaction
from app.models import User
from app.utils.authz import require_customer
from app.utils.authz import require_customer
from app.utils.money import to_money

# Calendário financeiro oficial: mês civil em America/Sao_Paulo.
FINANCIAL_TZ = ZoneInfo("America/Sao_Paulo")



def _ultimos_7d_dates() -> list:
    """Janela fixa de 7 dias: hoje e os 6 dias anteriores, em ordem crescente."""
    hoje = date.today()
    return [hoje - timedelta(days=i) for i in range(6, -1, -1)]

def _empty_ultimos_7d() -> list:
    return [
        {"dia": d.isoformat(), "entradas": 0.0, "saidas": 0.0, "saldo_dia": 0.0}
        for d in _ultimos_7d_dates()
    ]

def _ultimos_7d_from_ledger(db: Session, user_id: int) -> list:
    from app.models.pix_ledger import PixLedger

    dias = _ultimos_7d_dates()
    day_map = {
        d.isoformat(): {"dia": d.isoformat(), "entradas": 0.0, "saidas": 0.0, "saldo_dia": 0.0}
        for d in dias
    }

    rows = (
        db.query(PixLedger)
        .filter(PixLedger.user_id == user_id)
        .order_by(PixLedger.id.desc())
        .limit(500)
        .all()
    )

    for row in rows:
        dt = row.created_at
        if dt is None:
            continue
        dia = dt.date().isoformat()
        if dia not in day_map:
            continue
        amount = float(row.amount or 0)
        if row.kind == "credit":
            day_map[dia]["entradas"] += amount
        elif row.kind == "debit":
            day_map[dia]["saidas"] += amount

    ultimos_7d = [day_map[d.isoformat()] for d in dias]
    for item in ultimos_7d:
        item["saldo_dia"] = item["entradas"] - item["saidas"]
    return ultimos_7d


def _agora_utc() -> datetime:
    """Instante atual em UTC (aware). Valor naive é tratado como UTC."""
    agora = datetime.utcnow()
    if agora.tzinfo is None:
        agora = agora.replace(tzinfo=timezone.utc)
    return agora.astimezone(timezone.utc)


def _janela_mes_financeiro(agora_utc: datetime) -> dict:
    """
    Mês civil corrente em America/Sao_Paulo, com limites convertidos para UTC.

    Janela semiaberta: [inicio_utc, fim_utc). Os agregados mensais são
    limitados também por corte_utc (o próprio "agora"): registros com data
    futura dentro do mês não entram no mês corrente.
    """
    local = agora_utc.astimezone(FINANCIAL_TZ)
    inicio_local = datetime(local.year, local.month, 1, tzinfo=FINANCIAL_TZ)
    if local.month == 12:
        fim_local = datetime(local.year + 1, 1, 1, tzinfo=FINANCIAL_TZ)
    else:
        fim_local = datetime(local.year, local.month + 1, 1, tzinfo=FINANCIAL_TZ)
    return {
        "inicio_utc": inicio_local.astimezone(timezone.utc),
        "fim_utc": fim_local.astimezone(timezone.utc),
        "corte_utc": agora_utc.astimezone(timezone.utc),
        "dia_atual": local.day,
        "dias_mes": calendar.monthrange(local.year, local.month)[1],
    }


def _agregados_ledger(db: Session, user_id: int, janela: dict) -> dict:
    """
    Agregados oficiais do PixLedger via SQL (sem carregar o histórico):
    saldo acumulado, entradas/saídas da janela mensal e contagens.
    Valores monetários em Decimal (to_money).
    """
    from app.models.pix_ledger import PixLedger
    from sqlalchemy import and_, case, func

    no_mes = and_(
        PixLedger.created_at >= janela["inicio_utc"],
        PixLedger.created_at < janela["fim_utc"],
        PixLedger.created_at <= janela["corte_utc"],
    )
    row = (
        db.query(
            func.count(PixLedger.id),
            func.coalesce(
                func.sum(
                    case(
                        (PixLedger.kind == "credit", PixLedger.amount),
                        else_=-PixLedger.amount,
                    )
                ),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (and_(PixLedger.kind == "credit", no_mes), PixLedger.amount),
                        else_=0,
                    )
                ),
                0,
            ),
            func.coalesce(
                func.sum(
                    case(
                        (and_(PixLedger.kind == "debit", no_mes), PixLedger.amount),
                        else_=0,
                    )
                ),
                0,
            ),
            func.count(case((no_mes, PixLedger.id))),
        )
        .filter(PixLedger.user_id == user_id)
        .one()
    )
    total_registros, saldo, entradas_mes, saidas_mes, registros_mes = row
    return {
        "total_registros": int(total_registros or 0),
        "registros_mes": int(registros_mes or 0),
        "saldo": to_money(saldo or 0),
        "entradas_mes": to_money(entradas_mes or 0),
        "saidas_mes": to_money(saidas_mes or 0),
    }


router = APIRouter(prefix="/api/v1/pix", tags=["pix"])

@router.get("/balance")
def get_balance(
    db: Session = Depends(get_db),
    current_user = Depends(require_customer),
):
    try:
        janela = _janela_mes_financeiro(_agora_utc())
        agregados = _agregados_ledger(db, current_user.id, janela)

        return {
            "saldo": float(agregados["saldo"]),
            "source": "real",
            "ultimos_7d": _ultimos_7d_from_ledger(db, current_user.id),
            "entradas_mes": float(agregados["entradas_mes"]),
            "saidas_mes": float(agregados["saidas_mes"]),
        }

    except Exception as exc:
        logger.error("[AUREA PIX] erro ao calcular saldo (%s)", type(exc).__name__)
        raise HTTPException(
            status_code=503,
            detail="Saldo PIX indisponível no momento.",
        ) from exc



@router.get("/history")
def get_history(
    current_user: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    """Retorna as últimas transações PIX do usuário autenticado."""

    try:
        from app.models.pix_ledger import PixLedger

        user_id = getattr(current_user, "id", 1)

        rows = (
            db.query(PixLedger)
            .filter(PixLedger.user_id == user_id)
            .order_by(PixLedger.created_at.desc(), PixLedger.id.desc())
            .limit(50)
            .all()
        )

        tipo_map = {"debit": "saida", "credit": "entrada"}

        result = [
            {
                "id": row.id,
                "tipo": tipo_map.get(row.kind, row.kind),
                "valor": float(row.amount),
                "descricao": row.description or "",
                "taxa_percentual": 0.0,
                "taxa_valor": 0.0,
                "valor_liquido": float(row.amount),
                "criado_em": row.created_at,
            }
            for row in rows
        ]


        return JSONResponse(
            content=jsonable_encoder(result, custom_encoder={Decimal: float})
        )
    except Exception as exc:
        logger.error("[AUREA PIX] erro ao carregar histórico (%s)", type(exc).__name__)
        raise HTTPException(
            status_code=503,
            detail="Histórico PIX indisponível no momento.",
        ) from exc

@router.get("/list")
def get_list(
    limit: int = 50,
    current_user: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    """Lista curta de movimentações PIX para home/painéis rápidos."""
    try:
        from app.models.pix_ledger import PixLedger

        safe_limit = max(1, min(int(limit or 50), 100))

        rows = (
            db.query(PixLedger)
            .filter(PixLedger.user_id == current_user.id)
            .order_by(PixLedger.created_at.desc(), PixLedger.id.desc())
            .limit(safe_limit)
            .all()
        )

        tipo_map = {"debit": "saida", "credit": "entrada"}

        result = [
            {
                "id": row.id,
                "tipo": tipo_map.get(row.kind, row.kind),
                "valor": float(row.amount),
                "descricao": row.description or "",
                "taxa_percentual": 0.0,
                "taxa_valor": 0.0,
                "valor_liquido": float(row.amount),
                "created_at": row.created_at,
            }
            for row in rows
        ]

        return JSONResponse(
            content=jsonable_encoder(result, custom_encoder={Decimal: float})
        )
    except Exception as exc:
        logger.exception("pix_list_failed")
        raise HTTPException(
            status_code=503,
            detail="Lista PIX indisponível no momento.",
        ) from exc

@router.get("/forecast")
def get_forecast(
    db: Session = Depends(get_db),
    current_user = Depends(require_customer),
):
    """
    Projeção conservadora do saldo até o fim do mês (calendário
    America/Sao_Paulo), a partir do PixLedger (fonte oficial).

    - saldo_atual: saldo acumulado oficial do ledger;
    - entradas_mes / saidas_mes: créditos / débitos do mês corrente;
    - previsao_fim_mes = saldo_atual - (saidas_mes / dia_atual) * dias_restantes,
      com dias_restantes = dias_mes - dia_atual. Não presume entradas futuras.

    Sem histórico no ledger, ou sem movimentação no mês corrente, não há base
    para projetar: nivel_risco = "indisponivel" (com análise específica).

    Retorna:
    {
      "saldo_atual": number,
      "entradas_mes": number,
      "saidas_mes": number,
      "previsao_fim_mes": number,
      "nivel_risco": "ok" | "atencao" | "alerta" | "critico" | "indisponivel",
      "analise": str,
      "recomendacoes": [str, ...]
    }
    """
    try:
        janela = _janela_mes_financeiro(_agora_utc())
        agregados = _agregados_ledger(db, current_user.id, janela)

        saldo_atual = agregados["saldo"]
        entradas = agregados["entradas_mes"]
        saidas = agregados["saidas_mes"]

        if agregados["total_registros"] == 0:
            payload = {
                "saldo_atual": saldo_atual,
                "entradas_mes": entradas,
                "saidas_mes": saidas,
                "previsao_fim_mes": saldo_atual,
                "nivel_risco": "indisponivel",
                "analise": (
                    "Ainda não há histórico de movimentações PIX suficiente "
                    "para projetar o saldo até o fim do mês."
                ),
                "recomendacoes": [
                    "Assim que houver entradas e saídas PIX, a projeção conservadora será exibida aqui.",
                    "Acompanhe seu saldo pelo painel PIX.",
                ],
            }
            return JSONResponse(
                content=jsonable_encoder(payload, custom_encoder={Decimal: float})
            )

        if agregados["registros_mes"] == 0:
            payload = {
                "saldo_atual": saldo_atual,
                "entradas_mes": entradas,
                "saidas_mes": saidas,
                "previsao_fim_mes": saldo_atual,
                "nivel_risco": "indisponivel",
                "analise": (
                    "Não há movimentações PIX no mês corrente, então ainda não "
                    "existe ritmo de gastos para uma projeção conservadora. "
                    "A ausência de movimentação não indica estabilidade financeira."
                ),
                "recomendacoes": [
                    "A projeção será calculada após as primeiras movimentações PIX do mês.",
                    "Acompanhe seu saldo atual pelo painel PIX.",
                ],
            }
            return JSONResponse(
                content=jsonable_encoder(payload, custom_encoder={Decimal: float})
            )

        # Calendário financeiro (America/Sao_Paulo)
        dia_atual = max(janela["dia_atual"], 1)
        dias_mes = janela["dias_mes"]
        dias_restantes = max(dias_mes - dia_atual, 0)

        # Projeção conservadora: só saídas futuras, nenhuma entrada presumida
        media_saidas_dia = saidas / Decimal(dia_atual)
        previsao_fim_mes = to_money(
            saldo_atual - media_saidas_dia * Decimal(dias_restantes)
        )

        # Classificação de risco (limiares preservados)
        if previsao_fim_mes >= 0:
            # Se ainda sobra pelo menos 20% das entradas do mês, ok
            if entradas > 0 and previsao_fim_mes >= Decimal("0.2") * entradas:
                nivel_risco = "ok"
            else:
                nivel_risco = "atencao"
        else:
            # Negativo: olhar o tamanho do buraco
            if previsao_fim_mes >= Decimal("-200"):
                nivel_risco = "alerta"
            else:
                nivel_risco = "critico"

        # Análise textual
        if nivel_risco == "ok":
            analise = (
                "Projeção conservadora (sem considerar novas entradas): "
                "mantido o ritmo atual de saídas do mês, "
                "seu saldo projetado até o fim do mês está saudável."
            )
            recomendacoes = [
                "Continue acompanhando entradas e saídas pelo painel Super2.",
                "Mantenha uma reserva mínima em conta para imprevistos.",
                "Se possível, direcione parte do saldo para uma reserva recorrente."
            ]
        elif nivel_risco == "atencao":
            analise = (
                "Projeção conservadora (sem considerar novas entradas): "
                "seu saldo até o fim do mês ainda fecha no positivo, "
                "mas com pouca folga em relação ao ritmo atual de saídas."
            )
            recomendacoes = [
                "Evite gastos não essenciais nos próximos dias.",
                "Revise as principais saídas do mês e veja o que pode ser reduzido.",
                "Acompanhe o consultor financeiro PIX para ajustar o ritmo de gastos."
            ]
        elif nivel_risco == "alerta":
            analise = (
                "Projeção conservadora (sem considerar novas entradas): "
                "se o ritmo de saídas continuar igual, há risco de fechar o mês "
                "no vermelho ou muito próximo de zero. É um cenário de alerta."
            )
            recomendacoes = [
                "Reduza imediatamente gastos variáveis e de lazer.",
                "Segure compras que não sejam realmente essenciais.",
                "Use o modo consultor financeiro para identificar onde cortar gastos."
            ]
        else:  # critico
            analise = (
                "Projeção conservadora (sem considerar novas entradas): "
                "pelo ritmo atual de saídas, você pode terminar o mês "
                "no negativo de forma mais pesada. É um cenário crítico."
            )
            recomendacoes = [
                "Corte tudo que não for essencial até recuperar o equilíbrio.",
                "Avalie renegociar dívidas ou parcelamentos, se houver.",
                "Busque aumentar entradas (trabalhos extras, recebíveis antecipados)."
            ]

        payload = {
            "saldo_atual": saldo_atual,
            "entradas_mes": entradas,
            "saidas_mes": saidas,
            "previsao_fim_mes": previsao_fim_mes,
            "nivel_risco": nivel_risco,
            "analise": analise,
            "recomendacoes": recomendacoes,
        }

        return JSONResponse(
            content=jsonable_encoder(payload, custom_encoder={Decimal: float})
        )
    except Exception as e:
        logger.exception("pix_forecast_failed")
        payload = {
            "saldo_atual": 0.0,
            "entradas_mes": 0.0,
            "saidas_mes": 0.0,
            "previsao_fim_mes": 0.0,
            "nivel_risco": "indisponivel",
            "analise": (
                "Não consegui calcular a previsão de saldo neste momento. "
                "Tente novamente em alguns instantes."
            ),
            "recomendacoes": [
                "Atualize a página do painel pix e tente novamente.",
                "Se o problema persistir, fale com o suporte Aurea Gold."
            ],
        }
        return JSONResponse(
            content=jsonable_encoder(payload, custom_encoder={Decimal: float}),
            status_code=200,
        )

from fastapi import Request, HTTPException
from time import perf_counter
from app.schemas.pix_send import (
    PixSendIntentAckRequest,
    PixSendIntentAckResponse,
    PixSendIntentRequest,
    PixSendIntentResponse,
    PixSendRequest,
    PixSendResponse,
)
from app.services.pix_send_intent_service import (
    PixSendIntentAckError,
    acknowledge_pix_send_intent,
    reserve_pix_send_intent,
)
from app.services.pix_service import send_pix
from app.core.rate_limit import Limiter
from app.core.observability import PIX_SEND_TOTAL, PIX_SEND_DURATION_SECONDS
from app.config import is_pix_send_enabled


def _pix_send_disabled_response() -> JSONResponse:
    # P0.1: resposta estável, sem detalhes internos. Retornada antes de
    # qualquer escrita (IdempotencyKey, Transaction, PixLedger, intent).
    return JSONResponse(
        content={"code": "PIX_SEND_DISABLED", "detail": "Envio de PIX indisponível."},
        status_code=503,
    )


@router.post("/send", response_model=PixSendResponse)
@limiter.limit("10/minute")
def post_pix_send(
    request: Request,
    body: PixSendRequest,
    db: Session = Depends(get_db),
    current_user = Depends(require_customer),
):
    # P0.1: sem payout real, nenhum débito. Fora do try para não virar 500.
    if not is_pix_send_enabled():
        return _pix_send_disabled_response()

    start = perf_counter()
    outcome = "error"
    try:
        idempotency_key = request.headers.get("Idempotency-Key")

        result = send_pix(
            db=db,
            user_id=current_user.id,
            valor=body.valor,
            chave_pix=body.chave_pix,
            descricao=body.descricao or "PIX",
            idempotency_key=idempotency_key,
        )        # Se vier dict, pode ser replay (200) ou conflito/in_progress (409)
        if isinstance(result, dict):
            code = result.get("code")

            # conflito / em processamento
            if code in ("IDEMPOTENCY_KEY_REUSE_DIFFERENT_PAYLOAD", "IDEMPOTENCY_IN_PROGRESS"):
                outcome = "error"
                return JSONResponse(
                    content=jsonable_encoder(result, custom_encoder={Decimal: float}),
                    status_code=409,
                )

            # replay concluído (não aplicar response_model aqui)
            outcome = "replay"
            return JSONResponse(
                content=jsonable_encoder(result, custom_encoder={Decimal: float}),
                status_code=200,
                headers={"X-Idempotency-Replayed": "true"},
            )

        outcome = "success"
        return PixSendResponse(
            id=result.id,
            valor=result.valor,
            taxa_percentual=result.taxa_percentual,
            taxa_valor=result.taxa_valor,
            valor_liquido=result.valor_liquido,
            status="success",
        )

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception:
        logger.exception("pix_send_failed")
        raise HTTPException(status_code=500, detail="Erro interno ao enviar PIX")
    finally:
        dur = perf_counter() - start
        try:
            PIX_SEND_TOTAL.labels(outcome=outcome).inc()
            PIX_SEND_DURATION_SECONDS.labels(outcome=outcome).observe(dur)
        except Exception:
            pass


@router.post("/send/intent", response_model=PixSendIntentResponse)
@limiter.limit("10/minute")
def post_pix_send_intent(
    request: Request,
    body: PixSendIntentRequest,
    db: Session = Depends(get_db),
    current_user=Depends(require_customer),
):
    """
    Reserva/recupera/renova a intent server-side de um envio PIX (M2).

    Nunca recebe user_id/fingerprint do chamador: o usuário vem sempre de
    current_user (JWT verificado) e o fingerprint é recalculado aqui a
    partir do payload já validado por este schema — nunca do JSON cru.

    Ver backend/app/services/pix_send_intent_service.py para o contrato
    completo (fail-closed em toda ambiguidade; nunca gera uma segunda
    send_key enquanto a intent anterior estiver pending).
    """
    # P0.1: não iniciar um fluxo que /pix/send jamais concluirá.
    if not is_pix_send_enabled():
        return _pix_send_disabled_response()

    try:
        result = reserve_pix_send_intent(
            db=db,
            user_id=current_user.id,
            valor=body.valor,
            chave_pix=body.chave_pix,
            descricao=body.descricao or "PIX",
            force_new=body.force_new,
        )
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))

    if result.get("force_new_rejected"):
        return JSONResponse(
            content=jsonable_encoder(result),
            status_code=409,
        )

    return result


@router.post("/send/intent/ack", response_model=PixSendIntentAckResponse)
@limiter.limit("10/minute")
def post_pix_send_intent_ack(
    request: Request,
    body: PixSendIntentAckRequest,
    db: Session = Depends(get_db),
    current_user=Depends(require_customer),
):
    """
    Confirma (ack) que a send_key da intent atual foi genuinamente
    processada com sucesso — verificado sempre server-side contra o
    mecanismo real de idempotência do PIX (`pix-send:`), nunca contra a
    alegação do chamador de que "recebeu 200". Idempotente: chamar de
    novo uma intent já acknowledged não falha.
    """
    try:
        result = acknowledge_pix_send_intent(
            db=db,
            user_id=current_user.id,
            send_key=body.send_key,
        )
    except PixSendIntentAckError as e:
        raise HTTPException(status_code=409, detail=str(e))

    return result
