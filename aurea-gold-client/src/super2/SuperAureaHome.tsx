import React, { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {API_BASE, USER_EMAIL, sendPix, fetchPixList, fetchWalletPartnerStatus, finiteOrNull, normalizeRiskLevel, type PixListItem, type PixRiskLevel, type WalletPartnerStatus} from "./api";
import { IaHeadlineLab } from "./IaHeadlineLab";
import AureaAIChat from "./AureaAIChat";
import AureaPixChart from "./AureaPixChart";
import { apiGet } from "../lib/api";
import { getToken, getSessionUserDisplayName, decodeJwtPayload } from "../lib/auth";
import { saveTokens } from "../auth/authClient";
import { pixIntentManager, type PixIntentPayload } from "../lib/pixIntentManager";
import {
  Wallet,
  TrendingUp,
  Gauge,
  ArrowDownCircle,
  ArrowUpCircle,
  Clock3,
  Send,
  Download,
  ReceiptText,
  AlertTriangle,
} from "lucide-react";

type PixShortcutAction = "enviar" | "receber" | "extrato";
type HomeOpeningLayer = "saldo" | "cofrinhos" | "investimentos" | "cripto";
type FinanceLoadStatus = "loading" | "ok" | "error" | "no_session";
type ContaInnerPage =
  | "guardado"
  | "investido"
  | "espaco"
  | "entradas"
  | "saidas"
  | "contas"
  | "enviar"
  | "receber"
  | "extrato";

type ContaInnerPageInfo = {
  Icon: LucideIcon;
  eyebrow: string;
  title: string;
  value: string;
  description: string;
  detail: string;
  actionLabel?: string;
  action?: () => void;
};

type SuperAureaHomeProps = {
  onPixShortcut?: (action: PixShortcutAction) => void;
  onLogout?: () => void;
};

function handlePixShortcutFallback(action: PixShortcutAction) {
  alert(
    "Atalho em construção. Em breve este botão vai levar direto para o painel correspondente do Aurea Gold. 😉"
  );
}

function handleOpenFullIA() {
  const el = document.getElementById("aurea-ai-chat-panel");
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

type AureaServiceKey =
  | "negocios"
  | "ajuda"
  | "open_finance"
  | "cobrar"
  | "qrcode"
  | "emprestimos"
  | "cartoes"
  | "seguros_assistencias"
  | "recarga_celular"
  | "assinaturas"
  | "cofrinhos"
  | "investimentos"
  | "criptomoedas"
  | "informe_rendimentos"
  // Serviços de negócio inspirados no Mercado Pago
  | "vendas"
  | "produtos"
  | "relatorios_faturamento"
  | "gestao_caixa"
  | "taxas_parcelas"
  | "maquininhas"
  | "config_negocio";

function handleServiceShortcut(service: AureaServiceKey) {
  alert(
    "Funcionalidade em construção.\n\n" +
      "Esta área do Aurea Gold vai ser ligada a fluxos reais (ex.: empréstimos, cartões, investimentos, cofrinhos, etc.).\n" +
      "Por enquanto, ela está aqui como protótipo visual do aplicativo oficial."
  );
}

  function formatBRL(value: number | null): string {
    if (value === null || Number.isNaN(value)) {
      return "R$ 0,00";
    }

    return "R$ " + value.toFixed(2).replace(".", ",");
  }

export default function SuperAureaHome({ onPixShortcut, onLogout }: SuperAureaHomeProps) {
  useEffect(() => {
    let alive = true;

    async function loadSessionDisplayName() {
      const token = getToken();

      if (!token) {
        if (alive) setSessionDisplayName(getSessionUserDisplayName());
        return;
      }

      try {
        const resp = await fetch(`${API_BASE}/api/v1/users/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (resp.ok) {
          const data = await resp.json();

          const fullName =
            typeof data?.full_name === "string"
              ? data.full_name.trim()
              : "";

          const email =
            typeof data?.email === "string"
              ? data.email.trim()
              : "";

          if (alive && fullName) {
            setSessionDisplayName(fullName);
            return;
          }

          if (alive && email) {
            const clean = email
              .split("@")[0]
              .replace(/[._-]+/g, " ")
              .trim()
              .replace(/\b\w/g, (m: string) => m.toUpperCase());

            if (clean) {
              setSessionDisplayName(clean);
              return;
            }
          }
        }
      } catch (err) {
        console.warn("[SuperAureaHome] users/me falhou, usando fallback do token", err);
      }

      if (alive) {
        setSessionDisplayName(getSessionUserDisplayName());
      }
    }

    loadSessionDisplayName();

    return () => {
      alive = false;
    };
  }, []);

  const [saldoReal, setSaldoReal] = useState<number | null>(null);
  const [saldoModo, setSaldoModo] = useState<"simulado" | "real">("simulado");
  const [walletPartnerStatus, setWalletPartnerStatus] =
    useState<WalletPartnerStatus | null>(null);
  const [walletPartnerStatusError, setWalletPartnerStatusError] =
    useState<string | null>(null);
  const [sessionDisplayName, setSessionDisplayName] = useState<string>("Cliente Aurea");

  const DEV_LOGIN_ENABLED =
    (import.meta as any).env?.DEV ||
    new URLSearchParams(window.location.search).get("devlogin") === "1";

  const [needAuth, setNeedAuth] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [authPass, setAuthPass] = useState("");
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    let alive = true;

    fetchWalletPartnerStatus()
      .then((status) => {
        if (!alive) return;
        setWalletPartnerStatus(status);
        setWalletPartnerStatusError(null);
      })
      .catch((err) => {
        console.error("[SuperAureaHome] Erro ao carregar status do parceiro:", err);
        if (!alive) return;
        setWalletPartnerStatusError("Não consegui confirmar o modo da wallet agora.");
      });

    return () => {
      alive = false;
    };
  }, []);

  const isPartnerWalletReal =
    walletPartnerStatus?.wallet_mode === "partner" &&
    walletPartnerStatus?.real_money === true;

  // Modo da carteira: "demo" só quando o backend confirma que não é parceiro real.
  // Status ainda não carregado ou com falha nunca vira demonstração.
  const walletModeState: "loading" | "demo" | "real" | "unknown" = isPartnerWalletReal
    ? "real"
    : walletPartnerStatus !== null
    ? "demo"
    : walletPartnerStatusError
    ? "unknown"
    : "loading";

  const homeWalletModeLabel =
    walletModeState === "real"
      ? "Conta parceira ativa"
      : walletModeState === "demo"
      ? "Modo demonstração"
      : walletModeState === "loading"
      ? "Verificando modo da conta"
      : "Modo não confirmado";

  const homeWalletModeDescription =
    walletModeState === "real"
      ? `Operação real via provedor ${walletPartnerStatus?.provider || "partner"}.`
      : walletModeState === "demo"
      ? "Ambiente de demonstração, sem movimentar dinheiro real. A operação real será ativada via parceiro financeiro homologado."
      : walletModeState === "loading"
      ? "Confirmando o modo da carteira."
      : "Indicadores financeiros indisponíveis até o modo da carteira ser confirmado.";

  async function doDevLogin() {
    if (!DEV_LOGIN_ENABLED) return;
    setAuthErr(null);
    setAuthBusy(true);
    try {
      const resp = await fetch(`${API_BASE}/api/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: authEmail.trim(), password: authPass }),
      });

      const txt = await resp.text();
      if (!resp.ok) throw new Error(txt || `login ${resp.status}`);

      const j = JSON.parse(txt);
      const atRaw = String(j?.access_token || "");
      const rtRaw = String(j?.refresh_token || "");

      const pickJwt = (v: string) =>
        (v.match(/eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/) || [])[0] || "";

      const at = (pickJwt(atRaw) || atRaw).trim();
      const rt = rtRaw.trim();

      if (!at || at.length < 20) throw new Error("access_token vazio/curto");

      saveTokens(at, rt && rt.length >= 24 ? rt : null);

      location.reload();
    } catch (e: any) {
      console.warn("❌ Dev login falhou:", e);
      setAuthErr(e?.message || String(e));
    } finally {
      setAuthBusy(false);
    }
  }

  const [saldoUpdatedAt, setSaldoUpdatedAt] = useState<string | null>(null);
  const [entradasMes, setEntradasMes] = useState<number | null>(null);
  const [saidasMes, setSaidasMes] = useState<number | null>(null);
  const [pixInsight, setPixInsight] = useState<string | null>(null);
  const [pixInsightLoading, setPixInsightLoading] = useState(false);
  const [pixInsightError, setPixInsightError] = useState<string | null>(null);

  // ---- PIX MODALS (Send / Extrato) ----
  const [reloadKey, setReloadKey] = useState(0);

  const [pixSendOpen, setPixSendOpen] = useState(false);
  const [pixSendDest, setPixSendDest] = useState("");
  const [pixSendValor, setPixSendValor] = useState("");
  const [pixSendMsg, setPixSendMsg] = useState("");
  const [pixSendBusy, setPixSendBusy] = useState(false);
  const [pixSendErr, setPixSendErr] = useState<string | null>(null);
  const [pixSendOk, setPixSendOk] = useState<string | null>(null);

  const [pixExtratoOpen, setPixExtratoOpen] = useState(false);
  const [pixExtratoBusy, setPixExtratoBusy] = useState(false);
  const [pixExtratoErr, setPixExtratoErr] = useState<string | null>(null);
  const [pixExtratoItems, setPixExtratoItems] = useState<PixListItem[] | null>(null);
  const [homeRecentItems, setHomeRecentItems] = useState<PixListItem[] | null>(null);
  const [homeRecentLoading, setHomeRecentLoading] = useState(false);

    // nivel_risco aceito do backend; desconhecido/ausente = null (exibido como Indisponível).
    const [forecastNivel, setForecastNivel] = useState<PixRiskLevel | null>(null);
    const [forecastPrevisaoFimMes, setForecastPrevisaoFimMes] =
      useState<number | null>(null);
    const [homeOpeningLayer, setHomeOpeningLayer] =
      useState<HomeOpeningLayer>("saldo");
    const [contaInnerPage, setContaInnerPage] = useState<ContaInnerPage | null>(null);

    // Estado de carga dos indicadores financeiros: distingue carregando, erro,
    // sessão ausente e dado válido (inclusive zero legítimo vindo do backend).
    const [balanceStatus, setBalanceStatus] = useState<FinanceLoadStatus>("loading");
    const [forecastStatus, setForecastStatus] = useState<FinanceLoadStatus>("loading");

    function clearFinancialIndicators() {
      setSaldoReal(null);
      setSaldoModo("simulado");
      setSaldoUpdatedAt(null);
      setEntradasMes(null);
      setSaidasMes(null);
      setForecastNivel(null);
      setForecastPrevisaoFimMes(null);
    }

    useEffect(() => {
  let alive = true;

  async function loadSaldo() {
    // Nunca reaproveita valores de uma carga anterior (outro usuário/sessão).
    clearFinancialIndicators();

    const tok = getToken();
    if (!tok) {
      // Sem token: não chama endpoints protegidos (evita 401 em loop)
      setBalanceStatus("no_session");
      setForecastStatus("no_session");
      return;
    }

    setBalanceStatus("loading");
    setForecastStatus("loading");

    // --- 1) Saldo + entradas/saídas via /api/v1/pix/balance ---
    try {
      const data: any = await apiGet("/api/v1/pix/balance?days=7");
      if (!alive) return;

      const saldo = finiteOrNull(data?.saldo) ?? finiteOrNull(data?.balance);
      const modoReal = data?.source === "real" ? "real" : "simulado";

      setSaldoReal(saldo);
      setSaldoModo(modoReal);
      if (modoReal === "real") setNeedAuth(false);
      setSaldoUpdatedAt(modoReal === "real" && saldo !== null ? new Date().toISOString() : null);
      // Campo ausente/inválido fica null (Indisponível) — nunca vira zero.
      setEntradasMes(finiteOrNull(data?.entradas_mes));
      setSaidasMes(finiteOrNull(data?.saidas_mes));
      setBalanceStatus("ok");
    } catch (e) {
      console.error("[SuperAureaHome] Erro ao carregar saldo:", e);
      if (!alive) return;
      setSaldoReal(null);
      setSaldoUpdatedAt(null);
      setEntradasMes(null);
      setSaidasMes(null);
      setBalanceStatus("error");
      if (/401|Token ausente/i.test(String(e))) setNeedAuth(true);
    }

    // --- 2) Forecast PIX (projeção conservadora) ---
    try {
      const forecastData: any = await apiGet("/api/v1/pix/forecast");
      if (!alive) return;

      setForecastNivel(normalizeRiskLevel(forecastData?.nivel_risco));
      setForecastPrevisaoFimMes(finiteOrNull(forecastData?.previsao_fim_mes));
      setForecastStatus("ok");
    } catch (e) {
      console.error("[SuperAureaHome] Erro ao carregar previsão:", e);
      if (!alive) return;
      setForecastNivel(null);
      setForecastPrevisaoFimMes(null);
      setForecastStatus("error");
    }
  }

  loadSaldo();

  return () => {
    alive = false;
  };
}, [reloadKey]);

// Sessão inválida detectada em qualquer chamada: descarta indicadores já exibidos.
useEffect(() => {
  if (!needAuth) return;
  clearFinancialIndicators();
  setBalanceStatus("no_session");
  setForecastStatus("no_session");
}, [needAuth]);

useEffect(() => {
  let alive = true;
  const tok = getToken();

  if (!tok) {
    setHomeRecentItems(null);
    return () => {
      alive = false;
    };
  }

  async function loadHomeRecent() {
    try {
      setHomeRecentLoading(true);
      const items = await fetchPixList(4);

      if (!alive) return;
      setHomeRecentItems(Array.isArray(items) ? items.slice(0, 4) : []);
    } catch (e) {
      if (!alive) return;
      setHomeRecentItems([]);
    } finally {
      if (alive) {
        setHomeRecentLoading(false);
      }
    }
  }

  loadHomeRecent();

  return () => {
    alive = false;
  };
}, [reloadKey]);

async function handleHomeInsight() {
    if (pixInsightLoading) return;
    setPixInsightError(null);
    setPixInsightLoading(true);

    try {
      const resp = await fetch(`${API_BASE}/api/v1/ai/headline`, {
        method: "POST",
        headers: (() => {
            // AUREA_AI_AUTH_HEADER: injeta Bearer quando houver token
            const h: Record<string, string> = { "Content-Type": "application/json" };
            const tok = getToken();
            if (tok) h["Authorization"] = `Bearer ${tok}`;
            return h;
          })(),
        body: JSON.stringify({
          message: "resumo rápido do mês no pix"
        })
      });

      if (!resp.ok) {
        setPixInsightError("Erro ao buscar Insight PIX");
        return;
      }

      const data = await resp.json();
      setPixInsight(data?.headline || "Insight PIX disponível");
    } catch (err) {
        if (/401|Token ausente/i.test(String(err))) setNeedAuth(true);

      setPixInsightError("Falha de comunicação com IA");
    } finally {
      setPixInsightLoading(false);
    }
  }


  
  // AUREA_PIX_MODALS_V1
  function openPixSend() {
    if (!getToken()) {
      setNeedAuth(true);
      return;
    }
    setPixSendOk(null);
    setPixSendErr(null);
    setPixSendOpen(true);
  }

  async function submitPixSend() {
    if (pixSendBusy) return;
    const tok = getToken();
    if (!tok) {
      setNeedAuth(true);
      setPixSendErr("Sem token. Abra pelo link/QR com #at=...");
      return;
    }

    const ownerId = decodeJwtPayload(tok)?.sub;

    if (typeof ownerId !== "string" || ownerId.trim() === "") {
      setPixSendErr(
        "Não foi possível identificar sua sessão. Entre novamente na Aurea Gold."
      );
      return;
    }

    const dest = pixSendDest.trim();
    const v = Number(String(pixSendValor).replace(",", "."));
    if (!dest) {
      setPixSendErr("Informe o destino (chave/conta).");
      return;
    }
    if (!(v > 0)) {
      setPixSendErr("Informe um valor válido.");
      return;
    }

    const descricao = pixSendMsg.trim() || null;
    const intentPayload: PixIntentPayload = { dest, valor: v, descricao };

    setPixSendBusy(true);
    setPixSendErr(null);
    try {
      // 1) Reserva/recupera a intent — a send_key é sempre a que o
      // backend devolver, nunca gerada localmente.
      let reservation;
      try {
        reservation = await pixIntentManager.reserveIntent(intentPayload);
      } catch (err) {
        console.error("[SuperAureaHome] Falha ao reservar intent PIX:", err);
        setPixSendErr("Não consegui verificar essa operação agora. Tente novamente em instantes.");
        return;
      }

      if (reservation.state === "acknowledged") {
        // Já existe um PIX concluído para exatamente este payload —
        // exige confirmação humana explícita antes de qualquer coisa.
        const confirmado = window.confirm(
          "Um PIX com estes mesmos dados já foi concluído.\n" +
          "Deseja enviar outro PIX igual?"
        );

        if (!confirmado) {
          return;
        }

        let renewed;
        try {
          renewed = await pixIntentManager.reserveNewIntent(intentPayload);
        } catch (err) {
          console.error("[SuperAureaHome] Falha ao iniciar nova intent PIX:", err);
          setPixSendErr("Não consegui iniciar uma nova operação agora. Tente novamente em instantes.");
          return;
        }

        if (renewed.forceNewRejected || !renewed.canSend || !renewed.sendKey) {
          // Fail-closed: o backend recusou (ainda há uma operação
          // pendente/em reconciliação). Nunca gerar K2 localmente.
          setPixSendErr("Existe uma operação ainda pendente para estes dados. Tente novamente em instantes.");
          return;
        }

        reservation = renewed;
      }

      if (!reservation.canSend || !reservation.sendKey) {
        setPixSendErr("Não foi possível preparar o envio agora. Tente novamente em instantes.");
        return;
      }

      const sendKey = reservation.sendKey;

      // 2) Envio real — payload idêntico ao usado na reserva, idem_key =
      // exatamente a send_key devolvida pelo backend (vai no header
      // Idempotency-Key dentro de sendPix()).
      try {
        await sendPix({ dest, valor: v, msg: descricao, idem_key: sendKey });
      } catch (e: any) {
        // Timeout/erro de rede/HTTP: NÃO chamar ack, NÃO gerar nova key.
        // Uma nova tentativa fará reserveIntent() recuperar esta mesma
        // send_key no backend.
        const msg = String(e?.message || e);
        if (/401|Token ausente/i.test(msg)) setNeedAuth(true);
        setPixSendErr("Falha ao enviar PIX.");
        return;
      }

      // 3) A partir daqui o PIX já pode estar concluído (2xx real) — uma
      // falha no ack NUNCA deve ser mostrada como falha financeira.
      try {
        await pixIntentManager.acknowledgeIntent(sendKey);
        setPixSendOk("PIX enviado ✅");
      } catch (ackErr) {
        console.error("[SuperAureaHome] PIX enviado, mas ack falhou:", ackErr);
        setPixSendOk(
          "PIX enviado com sucesso. A confirmação de segurança está pendente. " +
          "Se necessário, tente novamente; o sistema reutilizará a mesma operação."
        );
      }

      setPixSendDest("");
      setPixSendValor("");
      setPixSendMsg("");
      setReloadKey((k) => k + 1);
    } finally {
      setPixSendBusy(false);
    }
  }

  async function openPixExtrato() {
    const tok = getToken();
    if (!tok) {
      setNeedAuth(true);
      return;
    }
    setPixExtratoOpen(true);
    setPixExtratoBusy(true);
    setPixExtratoErr(null);
    try {
      const items = await fetchPixList(50);
      setPixExtratoItems(items || []);
    } catch (e: any) {
      const msg = String(e?.message || e);
      if (/401|Token ausente/i.test(msg)) setNeedAuth(true);
      setPixExtratoErr("Falha ao carregar extrato.");
      setPixExtratoItems(null);
    } finally {
      setPixExtratoBusy(false);
    }
  }

  const INDISPONIVEL = "Indisponível";
  const CARREGANDO = "Carregando...";

  // Demo: valores zerados rotulados. Real: só valores do backend.
  // Carregando/erro/sem sessão/campo ausente => nunca vira R$ 0,00.
  const isDemoWallet = walletModeState === "demo";
  const balanceLoading = walletModeState === "loading" || balanceStatus === "loading";
  const forecastLoading = walletModeState === "loading" || forecastStatus === "loading";
  const balanceTrusted =
    walletModeState === "real" && balanceStatus === "ok" && saldoModo === "real";
  const forecastTrusted = walletModeState === "real" && forecastStatus === "ok";

  function indicatorBRL(value: number | null, trusted: boolean, loading: boolean): string {
    if (isDemoWallet) return "R$ 0,00";
    if (loading) return CARREGANDO;
    if (!trusted || value === null) return INDISPONIVEL;
    return formatBRL(value);
  }

  const saldoDisplay = indicatorBRL(saldoReal, balanceTrusted, balanceLoading);

  const saldoUpdatedHHMM = saldoUpdatedAt
    ? new Date(saldoUpdatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : null;

  const resultadoMes =
    entradasMes !== null && saidasMes !== null
      ? entradasMes - saidasMes
      : null;


  // --- PIX Atalhos (wire definitivo) ---
  function handlePixAtalho(action: "send" | "receive" | "extrato") {
  
    const tok = getToken();
    if (!tok) {
      setNeedAuth(true);
      return;
    }

    if (action === "send") {
      setPixSendErr(null);
      setPixSendOk(null);
      setPixSendDest("");
      setPixSendValor("");
      setPixSendMsg("");
      setPixSendOpen(true);
      return;
    }

    if (action === "extrato") {
      void openPixExtrato();
      return;
    }

    alert("Receber PIX / QR Code: em breve ✅");
  }


  const openingLayerMeta: Record<
    HomeOpeningLayer,
    {
      eyebrow: string;
      title: string;
      description: string;
      primaryLabel: string;
      primaryAction: AureaServiceKey;
      secondaryLabel: string;
      secondaryAction: AureaServiceKey;
    }
  > = {
    saldo: {
      eyebrow: "Saldo",
      title: "Sua carteira em movimento",
      description:
        "Saldo, extrato, PIX e visão operacional da conta em uma leitura rápida.",
      primaryLabel: "Ver extrato",
      primaryAction: "ajuda",
      secondaryLabel: "Abrir cartões",
      secondaryAction: "cartoes",
    },
    cofrinhos: {
      eyebrow: "Cofrinhos",
      title: "Organize metas e reservas",
      description:
        "Separe objetivos, acompanhe evolução e crie camadas de reserva dentro da Aurea.",
      primaryLabel: "Abrir cofrinhos",
      primaryAction: "cofrinhos",
      secondaryLabel: "Ver metas",
      secondaryAction: "cofrinhos",
    },
    investimentos: {
      eyebrow: "Investimentos",
      title: "Crescimento financeiro da conta",
      description:
        "Acompanhe oportunidades de evolução patrimonial e produtos de crescimento da Aurea.",
      primaryLabel: "Ver investimentos",
      primaryAction: "investimentos",
      secondaryLabel: "Informe de rendimentos",
      secondaryAction: "informe_rendimentos",
    },
    cripto: {
      eyebrow: "Cripto",
      title: "Nova camada de ativos digitais",
      description:
        "A Aurea vai evoluir para expor criptoativos com leitura clara, segurança e contexto patrimonial.",
      primaryLabel: "Explorar cripto",
      primaryAction: "criptomoedas",
      secondaryLabel: "Abrir benefícios",
      secondaryAction: "seguros_assistencias",
    },
  };

  const currentOpeningLayer = openingLayerMeta[homeOpeningLayer];

  const safeSessionDisplayName =
    sessionDisplayName && sessionDisplayName !== "customer"
      ? sessionDisplayName
      : "Cliente Aurea";

  // Sem fonte confiável para guardado/investido/espaço/contas: nada é estimado.
  const semFonteDisplay = isDemoWallet ? "R$ 0,00" : INDISPONIVEL;
  const contasProximasDisplay = isDemoWallet ? "0" : INDISPONIVEL;

  const riskLevelLabel = (nivel: PixRiskLevel | null): string | null =>
    nivel === "critico"
      ? "Crítico"
      : nivel === "alerta"
      ? "Alerta"
      : nivel === "atencao"
      ? "Atenção"
      : nivel === "ok"
      ? "Tranquilo"
      : null; // indisponivel / ausente / desconhecido nunca é exibido como estável

  const forecastNivelDisplayLabel = isDemoWallet
    ? "Modo demonstração"
    : forecastLoading
    ? CARREGANDO
    : (forecastTrusted && riskLevelLabel(forecastNivel)) || INDISPONIVEL;

  // Projeção só é válida com nível de risco conhecido (não "indisponivel").
  const forecastProjectionValid =
    forecastTrusted && riskLevelLabel(forecastNivel) !== null && forecastPrevisaoFimMes !== null;

  const forecastPrevisaoFimMesDisplay = isDemoWallet
    ? "R$ 0,00"
    : forecastLoading
    ? CARREGANDO
    : forecastProjectionValid
    ? formatBRL(forecastPrevisaoFimMes)
    : INDISPONIVEL;

  const entradasMesDisplay = indicatorBRL(entradasMes, balanceTrusted, balanceLoading);
  const saidasMesDisplay = indicatorBRL(saidasMes, balanceTrusted, balanceLoading);

  // Resultado só existe quando entradas E saídas vieram do backend.
  const resultadoMesReal = balanceTrusted ? resultadoMes : null;
  const resultadoMesDisplay = indicatorBRL(resultadoMesReal, balanceTrusted, balanceLoading);
  const resultadoClass =
    resultadoMesReal !== null && resultadoMesReal >= 0 ? "text-emerald-300" : "text-red-300";
  const resultadoLabel =
    resultadoMesReal !== null && resultadoMesReal >= 0 ? "superávit" : "déficit";

  const mobilePerformanceCopy = isDemoWallet
    ? "Valores zerados para demonstração"
    : balanceLoading
    ? CARREGANDO
    : resultadoMesReal !== null
    ? resultadoMesReal >= 0
      ? `Resultado do mês ${formatBRL(resultadoMesReal)}`
      : `Mês em ajuste ${formatBRL(Math.abs(resultadoMesReal))}`
    : "Resultado do mês indisponível";


  const contaInnerPages: Record<ContaInnerPage, ContaInnerPageInfo> = {
    guardado: {
      Icon: Wallet,
      eyebrow: "Patrimônio rápido",
      title: "Guardado",
      value: semFonteDisplay,
      description: isDemoWallet ? "Valor de demonstração (zerado)." : "Sem fonte de dados confiável no momento.",
      detail: "Aqui vamos concentrar reserva, cofrinhos e valores separados da movimentação principal, sem representar dinheiro real enquanto a carteira estiver em demonstração.",
    },
    investido: {
      Icon: TrendingUp,
      eyebrow: "Patrimônio rápido",
      title: "Investido",
      value: semFonteDisplay,
      description: isDemoWallet ? "Valor de demonstração (zerado)." : "Sem fonte de dados confiável no momento.",
      detail: "Área preparada para produtos de investimento, rendimentos e evolução patrimonial quando houver parceiro homologado e fluxo autorizado.",
    },
    espaco: {
      Icon: Gauge,
      eyebrow: "Patrimônio rápido",
      title: "Espaço",
      value: semFonteDisplay,
      description: isDemoWallet ? "Valor de demonstração (zerado)." : "Sem fonte de dados confiável no momento.",
      detail: "Resumo do espaço operacional da conta para movimentações futuras, respeitando limites, KYC/KYB e bloqueio de dinheiro real no modo demo.",
    },
    entradas: {
      Icon: ArrowDownCircle,
      eyebrow: "Agenda financeira",
      title: "Entradas",
      value: entradasMesDisplay,
      description: isDemoWallet ? "Valor de demonstração (zerado)." : "Entradas registradas no mês.",
      detail: "Aqui ficam recebimentos esperados, cobranças e valores de entrada ainda sem liquidação real enquanto a carteira estiver em sandbox/demonstração.",
    },
    saidas: {
      Icon: ArrowUpCircle,
      eyebrow: "Agenda financeira",
      title: "Saídas",
      value: saidasMesDisplay,
      description: isDemoWallet ? "Valor de demonstração (zerado)." : "Saídas registradas no mês.",
      detail: "Área para organizar pagamentos, compromissos e previsões de saída sem executar pagamento real nesta etapa.",
    },
    contas: {
      Icon: Clock3,
      eyebrow: "Agenda financeira",
      title: "Contas",
      value: contasProximasDisplay,
      description: isDemoWallet ? "Valor de demonstração (zerado)." : "Sem fonte de dados confiável no momento.",
      detail: "Aqui vamos abrir a visão de contas, vencimentos e alertas, sem débito automático ou liquidação real por enquanto.",
    },
    enviar: {
      Icon: Send,
      eyebrow: "Ações rápidas",
      title: "Enviar",
      value: "PIX",
      description: "Envio Pix em ambiente seguro.",
      detail: "O envio real permanece bloqueado até parceiro financeiro homologado. O botão abaixo leva ao fluxo Pix preparado.",
      actionLabel: "Abrir envio Pix",
      action: () => (onPixShortcut ? onPixShortcut("enviar") : handlePixShortcutFallback("enviar")),
    },
    receber: {
      Icon: Download,
      eyebrow: "Ações rápidas",
      title: "Receber",
      value: "Cobrar",
      description: "Recebimento e cobrança Pix.",
      detail: "A cobrança real depende de PSP/BaaS homologado. O botão abaixo leva ao fluxo de recebimento Pix preparado.",
      actionLabel: "Abrir recebimento Pix",
      action: () => (onPixShortcut ? onPixShortcut("receber") : handlePixShortcutFallback("receber")),
    },
    extrato: {
      Icon: ReceiptText,
      eyebrow: "Ações rápidas",
      title: "Extrato",
      value: "Histórico",
      description: "Histórico da conta e Pix.",
      detail: "O extrato mostra eventos registrados e deve separar claramente demonstração, sandbox e movimentação real futura.",
      actionLabel: "Abrir extrato Pix",
      action: () => (onPixShortcut ? onPixShortcut("extrato") : handlePixShortcutFallback("extrato")),
    },
  };

  const selectedContaInnerPage = contaInnerPage ? contaInnerPages[contaInnerPage] : null;
  const SelectedContaInnerIcon = selectedContaInnerPage?.Icon;

  return (
    <section className="aurea-home-root w-full max-w-[390px] sm:max-w-[430px] md:max-w-[960px] mx-auto space-y-5 md:space-y-6 px-4 pt-8 pb-32 md:px-0 md:pt-0 md:pb-6">
      <div className="md:hidden ag-surface-elevated relative overflow-hidden px-5 pt-5 pb-4 rounded-[28px] border border-amber-500/20 shadow-[0_22px_60px_rgba(0,0,0,0.28)]">
        <div className="pointer-events-none absolute left-1/2 top-0 h-36 w-36 -translate-x-1/2 rounded-full bg-amber-400/10 blur-2xl" />

        <div className="relative z-10 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => handleServiceShortcut("ajuda")}
            className="rounded-[16px] border border-amber-500/15 bg-amber-500/12 px-3 py-2 text-[10px] font-semibold text-amber-100"
          >
            Ajuda
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="rounded-[16px] border border-amber-500/15 bg-[rgba(16,42,55,0.88)] px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#f4f8ff]"
            >
              Sair
            </button>
          )}
        </div>

        <div className="relative z-10 -mt-1 flex flex-col items-center text-center">
          <div className="ag-conta-monograma-css flex h-10 w-10 items-center justify-center rounded-full border border-amber-200/50 bg-[radial-gradient(circle_at_30%_18%,#fff8c6_0%,#f7dc70_24%,#d4af37_52%,#8a6208_100%)] shadow-[0_10px_22px_rgba(212,175,55,0.22)]">
            <span className="text-[0.78rem] font-black tracking-[-0.08em] text-[#082131] drop-shadow-sm">
              AG
            </span>
          </div>

          <p className="mt-1.5 text-[8.5px] uppercase tracking-[0.24em] text-[#D4AF37]">
            Aurea Gold
          </p>

          <h2 className="mt-1.5 text-[1.42rem] leading-[0.96] font-black tracking-[-0.04em] text-[#f4f8ff]">
            Olá, {safeSessionDisplayName}
          </h2>

          <p className="mt-1.5 max-w-[286px] text-[10.5px] leading-snug text-[#c8d0d8]">
            Sua conta digital em modo seguro, com saldo, produtos e atalhos em uma visão premium.
          </p>
        </div>

        <div className="relative z-10 mt-2.5 -mx-1 px-1">
          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {([
              { key: "saldo", label: "Saldo" },
              { key: "cofrinhos", label: "Cofrinhos" },
              { key: "investimentos", label: "Investimentos" },
              { key: "cripto", label: "Cripto" },
            ] as const).map((item) => {
              const isSelected = homeOpeningLayer === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setHomeOpeningLayer(item.key)}
                  className={`shrink-0 rounded-[14px] px-2.5 py-1 text-[9px] font-semibold transition ${
                    isSelected
                      ? "bg-[#eef3ff] text-[#0E2230] shadow-[0_10px_24px_rgba(2,8,20,0.18)]"
                      : "bg-[linear-gradient(180deg,#e2b611,#c99a06)] text-[#102734]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="hidden md:flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col">
          <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.10em] sm:tracking-[0.18em] text-[#D4AF37]">
            Aurea Gold • Conta
          </span>
          <h2 className="mt-1 text-[1.35rem] sm:text-2xl md:text-3xl font-bold text-[#f4f8ff] leading-tight">
            Sua carteira digital
          </h2>
        </div>

        <div className="hidden md:flex items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-[10px] uppercase tracking-[0.18em] ${
              walletModeState === "real"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-amber-500/16 bg-amber-500/10 text-amber-200"
            }`}
          >
            {homeWalletModeLabel}
          </span>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center rounded-full border border-amber-500/16 bg-[rgba(16,42,55,0.88)] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#f4f8ff] transition hover:border-amber-400/40 hover:bg-[rgba(212,175,55,0.12)]"
            >
              Sair
            </button>
          )}
        </div>
      </div>

        <div className={`${walletModeState === "unknown" || walletModeState === "loading" ? "block" : "hidden md:block"} rounded-2xl border border-amber-500/14 bg-[rgba(12,30,42,0.56)] px-4 py-3 text-[12px] text-[#D7D0BE]`}>
          <span className="font-semibold text-[#D4AF37]">{homeWalletModeLabel}</span>
          <span className="ml-1">{homeWalletModeDescription}</span>
          {walletPartnerStatusError && (
            <span className="block pt-1 text-rose-300">{walletPartnerStatusError}</span>
          )}
        </div>

      {homeOpeningLayer !== "saldo" && (
          <section className="md:hidden ag-hero -mt-2 rounded-t-[18px] border border-amber-500/16 border-t-0 px-4 py-5 bg-[radial-gradient(circle_at_top_right,rgba(212,175,55,0.12),transparent_20%),linear-gradient(180deg,rgba(14,34,48,0.98),rgba(10,24,34,0.98))] shadow-[0_18px_36px_rgba(2,8,20,0.34)]">
          <p className="text-[10px] uppercase tracking-[0.16em] text-[#D4AF37]">
            {currentOpeningLayer.eyebrow}
          </p>
          <h3 className="mt-2 text-[1.45rem] font-bold text-[#f4f8ff] leading-tight">
            {currentOpeningLayer.title}
          </h3>
          <p className="mt-2 text-sm text-[#D7D0BE]">
            {currentOpeningLayer.description}
          </p>

          <div className="mt-4 space-y-3">
            <div className="rounded-[18px] border border-amber-500/10 bg-[rgba(12,30,42,0.62)] px-4 py-4">
              <p className="text-sm font-semibold text-[#f4f8ff]">
                Camada ativa da conta
              </p>
              <p className="mt-0.5 text-[10px] leading-tight text-[#B8AD95]">
                Esta abertura mobile organiza a carteira por produtos, como o cliente espera em um app real.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleServiceShortcut(currentOpeningLayer.primaryAction)}
              className="ag-btn-primary px-4 py-2 text-[10px] uppercase tracking-[0.12em]"
            >
              {currentOpeningLayer.primaryLabel}
            </button>
            <button
              type="button"
              onClick={() => handleServiceShortcut(currentOpeningLayer.secondaryAction)}
              className="ag-btn-secondary px-4 py-2 text-[10px] uppercase tracking-[0.12em]"
            >
              {currentOpeningLayer.secondaryLabel}
            </button>
          </div>
        </section>
      )}

      {DEV_LOGIN_ENABLED && saldoModo !== "real" && needAuth && (
          <div className="rounded-2xl border border-amber-500/18 bg-[linear-gradient(180deg,rgba(14,34,48,0.94),rgba(10,24,34,0.98))] p-4 md:p-5">
            <p className="text-[11px] md:text-xs text-amber-200/80 uppercase tracking-[0.18em]">
              Conectar ao backend (DEV)
            </p>
            <p className="mt-1 text-xs md:text-sm text-[#d7e7ff]">
              Sem token nessa origem (<span className="text-[#f4f8ff]">{typeof window !== "undefined" ? window.location.origin : ""}</span>). Faça login e pronto.
            </p>

            <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-2">
              <input
                className="w-full rounded-xl bg-[rgba(12,30,42,0.88)] border border-amber-500/16 px-3 py-2 text-sm text-[#f4f8ff] placeholder:text-[#AFA58F]"
                placeholder="email/username"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                autoComplete="username"
              />
              <input
                className="w-full rounded-xl bg-[rgba(12,30,42,0.88)] border border-amber-500/16 px-3 py-2 text-sm text-[#f4f8ff] placeholder:text-[#AFA58F]"
                placeholder="senha"
                type="password"
                value={authPass}
                onChange={(e) => setAuthPass(e.target.value)}
                autoComplete="current-password"
              />
              <button
                className="rounded-xl bg-[linear-gradient(135deg,#C89B2D,#D4AF37)] hover:brightness-110 text-[#0E2230] font-semibold px-4 py-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={authBusy || !authEmail || !authPass}
                onClick={doDevLogin}
              >
                {authBusy ? "Conectando..." : "Conectar"}
              </button>
            </div>

            {authErr && <p className="mt-2 text-xs text-red-300">{authErr}</p>}

            <p className="mt-2 text-[10px] text-[#B8AD95]">
              Dica: isso aparece só em DEV (Vite) ou se abrir com <span className="text-[#D7D0BE]">?devlogin=1</span>.
            </p>
          </div>
        )}

        {/* Card de saldo principal */}
        <div className={`rounded-[22px] border border-amber-500/18 bg-[radial-gradient(circle_at_top_right,rgba(212,175,55,0.10),transparent_20%),linear-gradient(180deg,rgba(12,30,42,0.98),rgba(10,24,34,0.98))] px-4 py-2.5 sm:p-5 md:p-6 overflow-hidden shadow-[0_14px_34px_rgba(2,8,20,0.32),0_0_28px_rgba(212,175,55,0.07)] space-y-2.5 ${homeOpeningLayer !== "saldo" ? "hidden md:block" : ""} ${homeOpeningLayer === "saldo" ? "mt-0 rounded-[22px] md:rounded-[30px]" : ""}`}>
        <div className="md:hidden flex items-center justify-between gap-3">
          <div>
            <p className="aurea-edge-label text-[10px] uppercase tracking-[0.12em] text-[#D4AF37]">
                {walletModeState === "real"
                  ? "Conta conectada"
                  : walletModeState === "demo"
                    ? "Conta demo"
                    : walletModeState === "loading"
                      ? "Verificando conta"
                      : "Modo não confirmado"}
            </p>
            <p className="mt-1 text-[11px] text-[#B8AD95]">
              {mobilePerformanceCopy}
            </p>
          </div>
          <button
            type="button"
            onClick={() => (onPixShortcut ? onPixShortcut("extrato") : handlePixShortcutFallback("extrato"))}
            className="shrink-0 rounded-[14px] bg-[linear-gradient(180deg,#e2b611,#c99a06)] px-3 py-1 text-[10.5px] font-bold text-[#102734] shadow-[0_7px_14px_rgba(2,8,20,0.14)]"
          >
            Extrato →
          </button>
        </div>
        <div>
          <p className="aurea-edge-label hidden md:block text-[10px] sm:text-[11px] md:text-[12px] text-[#D4AF37] uppercase tracking-[0.14em] sm:tracking-[0.18em]">
            Saldo em conta
          </p>
          <p className="mt-1.5 text-[1.62rem] sm:text-4xl md:text-6xl font-black tracking-[-0.04em] text-[#f4f8ff] leading-[0.94]">
            {saldoDisplay}
          </p>
          <p className="mt-1 max-w-[320px] text-[10px] leading-snug md:text-[13px] text-[#D7D0BE]">
            {walletModeState === "real"
              ? "Disponível para movimentar via parceiro financeiro homologado."
              : walletModeState === "demo"
                ? "Modo demonstração: valores zerados, sem movimentação financeira real."
                : walletModeState === "loading"
                  ? "Verificando o modo da carteira. Movimentações aguardam confirmação."
                  : "Modo não confirmado: saldo indisponível e movimentações bloqueadas até a confirmação."}
          </p>
            {balanceTrusted && saldoUpdatedHHMM && (
              <p className="mt-1 text-[10px] md:text-[11px] text-[#B8AD95]">
                Atualizado às {saldoUpdatedHHMM}
              </p>
            )}
        </div>


            {selectedContaInnerPage ? (
              <section className="rounded-[28px] bg-[linear-gradient(180deg,#16364B_0%,#0D2436_100%)] px-5 pt-5 pb-6 shadow-[0_10px_22px_rgba(0,0,0,0.12)]">
                <button
                  type="button"
                  onClick={() => setContaInnerPage(null)}
                  className="inline-flex items-center rounded-full border border-emerald-300/30 bg-emerald-400/14 px-3 py-1 text-[11px] font-black text-emerald-200 shadow-[0_8px_18px_rgba(16,185,129,0.12)]"
                >
                  ← Voltar para Conta
                </button>

                <div className="mt-5 flex items-center gap-3">
                  {SelectedContaInnerIcon && (
                    <div className="flex h-12 w-12 items-center justify-center rounded-[16px] bg-[linear-gradient(180deg,#E6C84F_0%,#C99A06_100%)] text-[#0A1F2E] shadow-[0_8px_18px_rgba(15,23,42,0.14)]">
                      <SelectedContaInnerIcon size={24} strokeWidth={2.4} />
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="aurea-edge-label text-[10px] uppercase tracking-[0.18em] text-[#D4AF37]">
                      {selectedContaInnerPage.eyebrow}
                    </p>
                    <h3
                      className="mt-1 text-[#F5C842]"
                      style={{
                        fontSize: 22,
                        lineHeight: 1,
                        fontFamily: '"Arial Black", Arial, sans-serif',
                        fontWeight: 900,
                        letterSpacing: "-0.02em",
                      }}
                    >
                      {selectedContaInnerPage.title}
                    </h3>
                  </div>
                </div>

                <div className="mt-5 rounded-[24px] border border-white/12 bg-[linear-gradient(180deg,rgba(13,43,63,0.98),rgba(8,26,40,0.98))] px-4 py-4">
                  <p
                    className="text-[#F8FAFC]"
                    style={{
                      fontSize: 24,
                      lineHeight: 1,
                      fontFamily: '"Arial Black", Arial, sans-serif',
                      fontWeight: 900,
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {selectedContaInnerPage.value}
                  </p>

                  <p className="mt-3 text-[14px] font-semibold leading-relaxed text-[#CBD5E1]">
                    {selectedContaInnerPage.description}
                  </p>

                  <p className="mt-3 text-[12px] leading-relaxed text-[#B8AD95]">
                    {selectedContaInnerPage.detail}
                  </p>

                  {selectedContaInnerPage.action && selectedContaInnerPage.actionLabel && (
                    <button
                      type="button"
                      onClick={selectedContaInnerPage.action}
                      className="mt-4 inline-flex w-full items-center justify-center rounded-[18px] bg-[linear-gradient(180deg,#E6C84F_0%,#C99A06_100%)] px-4 py-3 text-[13px] font-black text-[#0A1F2E] shadow-[0_8px_18px_rgba(15,23,42,0.14)]"
                      style={{ fontFamily: '"Arial Black", Arial, sans-serif' }}
                    >
                      {selectedContaInnerPage.actionLabel}
                    </button>
                  )}
                </div>
              </section>
            ) : (
              <div className="space-y-5">
                <section className="rounded-[28px] bg-[linear-gradient(180deg,#16364B_0%,#0D2436_100%)] px-5 pt-5 pb-6 shadow-[0_10px_22px_rgba(0,0,0,0.12)]">
                  <div
                    className="text-[#D6DEE8]"
                    style={{
                      fontSize: 13,
                      fontFamily: '"Arial Black", Arial, sans-serif',
                      fontWeight: 900,
                    }}
                  >
                    Patrimônio rápido
                  </div>

                  <div className="mt-4 grid grid-cols-3" style={{ gap: 8 }}>
                    {[
                      { Icon: Wallet, title: "Guardado", subtitle: semFonteDisplay, page: "guardado" as ContaInnerPage },
                      { Icon: TrendingUp, title: "Investido", subtitle: semFonteDisplay, page: "investido" as ContaInnerPage },
                      { Icon: Gauge, title: "Espaço", subtitle: semFonteDisplay, page: "espaco" as ContaInnerPage },
                    ].map(({ Icon, title, subtitle, page }) => (
                      <button
                        key={title}
                        type="button"
                        onClick={() => setContaInnerPage(page)}
                        className="border border-[#0F172A]/16 bg-[linear-gradient(180deg,#E6C84F_0%,#C99A06_100%)] text-center shadow-[0_8px_18px_rgba(15,23,42,0.14)] transition active:scale-[0.97]"
                        style={{ height: 72, width: "85%", justifySelf: "center", borderRadius: 15, padding: "8px 6px", boxSizing: "border-box" }}
                      >
                        <div
                          className="mx-auto flex items-center justify-center rounded-[14px] bg-white/18"
                          style={{ width: 34, height: 34 }}
                        >
                          <Icon size={20} strokeWidth={2.4} className="text-[#0A1F2E]" />
                        </div>

                        <div
                          className="leading-tight text-[#0A1F2E]"
                          style={{
                            marginTop: 5,
                            fontSize: 11.8,
                            lineHeight: 1,
                            fontFamily: '"Arial Black", Arial, sans-serif',
                            fontWeight: 900,
                            letterSpacing: "-0.01em",
                          }}
                        >
                          {title}
                        </div>

                        <p
                          className="leading-snug text-[#174F68]"
                          style={{ marginTop: 3, fontSize: 10.2, fontWeight: 800, lineHeight: 1.05 }}
                        >
                          {subtitle}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="rounded-[28px] bg-[linear-gradient(180deg,#16364B_0%,#0D2436_100%)] px-5 pt-5 pb-6 shadow-[0_10px_22px_rgba(0,0,0,0.12)]">
                  <div
                    className="text-[#D6DEE8]"
                    style={{
                      fontSize: 13,
                      fontFamily: '"Arial Black", Arial, sans-serif',
                      fontWeight: 900,
                    }}
                  >
                    Agenda financeira
                  </div>

                  <div className="mt-4 grid grid-cols-3" style={{ gap: 8 }}>
                    {[
                      { Icon: ArrowDownCircle, title: "Entradas", subtitle: entradasMesDisplay, page: "entradas" as ContaInnerPage },
                      { Icon: ArrowUpCircle, title: "Saídas", subtitle: saidasMesDisplay, page: "saidas" as ContaInnerPage },
                      { Icon: Clock3, title: "Contas", subtitle: contasProximasDisplay, page: "contas" as ContaInnerPage },
                    ].map(({ Icon, title, subtitle, page }) => (
                      <button
                        key={title}
                        type="button"
                        onClick={() => setContaInnerPage(page)}
                        className="border border-[#0F172A]/16 bg-[linear-gradient(180deg,#E6C84F_0%,#C99A06_100%)] text-center shadow-[0_8px_18px_rgba(15,23,42,0.14)] transition active:scale-[0.97]"
                        style={{ height: 72, width: "85%", justifySelf: "center", borderRadius: 15, padding: "8px 6px", boxSizing: "border-box" }}
                      >
                        <div
                          className="mx-auto flex items-center justify-center rounded-[14px] bg-white/18"
                          style={{ width: 34, height: 34 }}
                        >
                          <Icon size={20} strokeWidth={2.4} className="text-[#0A1F2E]" />
                        </div>

                        <div
                          className="leading-tight text-[#0A1F2E]"
                          style={{
                            marginTop: 5,
                            fontSize: 11.8,
                            lineHeight: 1,
                            fontFamily: '"Arial Black", Arial, sans-serif',
                            fontWeight: 900,
                            letterSpacing: "-0.01em",
                          }}
                        >
                          {title}
                        </div>

                        <p
                          className="leading-snug text-[#174F68]"
                          style={{ marginTop: 3, fontSize: 10.2, fontWeight: 800, lineHeight: 1.05 }}
                        >
                          {subtitle}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="rounded-[28px] bg-[linear-gradient(180deg,#16364B_0%,#0D2436_100%)] px-5 pt-5 pb-6 shadow-[0_10px_22px_rgba(0,0,0,0.12)]">
                  <div
                    className="text-[#D6DEE8]"
                    style={{
                      fontSize: 13,
                      fontFamily: '"Arial Black", Arial, sans-serif',
                      fontWeight: 900,
                    }}
                  >
                    Ações rápidas
                  </div>

                  <div className="mt-5 grid grid-cols-3" style={{ gap: 8 }}>
                    {[
                      { Icon: Send, title: "Enviar", subtitle: "PIX", page: "enviar" as ContaInnerPage },
                      { Icon: Download, title: "Receber", subtitle: "Cobrar", page: "receber" as ContaInnerPage },
                      { Icon: ReceiptText, title: "Extrato", subtitle: "Histórico", page: "extrato" as ContaInnerPage },
                    ].map(({ Icon, title, subtitle, page }) => (
                      <button
                        key={title}
                        type="button"
                        onClick={() => setContaInnerPage(page)}
                        className="border border-[#0F172A]/16 bg-[linear-gradient(180deg,#E6C84F_0%,#C99A06_100%)] text-center shadow-[0_8px_18px_rgba(15,23,42,0.14)] transition active:scale-[0.97]"
                        style={{ height: 72, width: "85%", justifySelf: "center", borderRadius: 15, padding: "8px 6px", boxSizing: "border-box" }}
                      >
                        <div
                          className="mx-auto flex items-center justify-center rounded-[14px] bg-white/18"
                          style={{ width: 34, height: 34 }}
                        >
                          <Icon size={20} strokeWidth={2.4} className="text-[#0A1F2E]" />
                        </div>

                        <div
                          className="leading-tight text-[#0A1F2E]"
                          style={{
                            marginTop: 5,
                            fontSize: 11.8,
                            lineHeight: 1,
                            fontFamily: '"Arial Black", Arial, sans-serif',
                            fontWeight: 900,
                            letterSpacing: "-0.01em",
                          }}
                        >
                          {title}
                        </div>

                        <p
                          className="leading-snug text-[#174F68]"
                          style={{ marginTop: 3, fontSize: 10.2, fontWeight: 800, lineHeight: 1.05 }}
                        >
                          {subtitle}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            )}
        <div className="rounded-[24px] border border-amber-500/14 bg-[linear-gradient(180deg,rgba(14,34,48,0.96),rgba(10,24,34,0.98))] p-4 sm:p-5 md:p-5 overflow-hidden">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="aurea-edge-label text-[10px] sm:text-[11px] md:text-[12px] text-[#D4AF37] uppercase tracking-[0.14em] sm:tracking-[0.18em]">
                Previsão do mês • IA 3.0
              </p>
              <p className="mt-2 text-sm text-[#f4f8ff]">
                Risco atual:&nbsp;
                <span className="font-semibold text-white">{forecastNivelDisplayLabel}</span>
              </p>
            </div>

            <div className="text-left sm:text-right w-full sm:w-auto">
              <p className="aurea-edge-label text-[10px] uppercase tracking-[0.16em] text-[#B8AD95]">
                Projeção final
              </p>
              <p className="mt-1 text-sm font-semibold text-[#f4f8ff]">
                {forecastPrevisaoFimMesDisplay}
              </p>
            </div>
          </div>

          <p className="mt-3 text-[10px] sm:text-[11px] text-[#D7D0BE]">
            {isDemoWallet
              ? "Modo demonstração: valores zerados, sem dados reais."
              : walletModeState === "unknown"
                ? "Modo não confirmado: projeção indisponível até a confirmação da carteira."
                : walletModeState === "loading"
                  ? "Verificando o modo da carteira antes de projetar."
                  : "Projeção conservadora: considera o saldo atual e as saídas do mês, sem assumir entradas futuras. Não é garantia de resultado."}
          </p>
        </div>

{/* ===== RESUMO FINANCEIRO PREMIUM ===== */}
      </div>
      <div className={`ag-hero aurea-finance-summary px-5 py-5 sm:px-5 sm:py-5 overflow-hidden mb-6 space-y-4 rounded-[28px] border border-amber-500/16 bg-[radial-gradient(circle_at_top_right,rgba(212,175,55,0.12),transparent_20%),radial-gradient(circle_at_bottom_left,rgba(59,124,137,0.16),transparent_28%),linear-gradient(180deg,rgba(14,34,48,0.98),rgba(10,24,34,0.98))] shadow-[0_26px_58px_rgba(2,8,20,0.46),0_0_48px_rgba(212,175,55,0.14)] ${homeOpeningLayer !== "saldo" ? "hidden md:block" : ""}`}>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <div>
            <p className="aurea-edge-label text-[10px] md:text-[11px] text-amber-200/80 uppercase tracking-[0.16em]">
              Resumo financeiro do mês
            </p>
            <p className="text-sm md:text-base text-[#f4f8ff]">
              Entradas, saídas e resultado do mês em uma leitura rápida.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/60 bg-amber-500/10 px-3 py-1 text-[10px] text-amber-200">
            {walletModeState === "real"
              ? "Base operacional • dados do backend"
              : walletModeState === "demo"
                ? "Modo demonstração • valores zerados"
                : walletModeState === "loading"
                  ? "Verificando modo da conta"
                  : "Modo não confirmado • dados indisponíveis"}
          </span>
        </div>

        <div className="aurea-finance-grid grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px]">
          <div className="ag-card aurea-finance-card px-5 py-4 border border-[rgba(96,214,159,0.28)] bg-[radial-gradient(circle_at_top_right,rgba(96,214,159,0.10),transparent_26%),linear-gradient(180deg,rgba(25,32,18,0.96),rgba(11,14,10,0.98))] shadow-[0_14px_28px_rgba(0,0,0,0.30)]">
            <p className="aurea-finance-card-title text-[10px] text-emerald-200/90 uppercase tracking-[0.10em]">
              Entradas no mês
            </p>
            <p className="mt-1 text-lg font-semibold text-emerald-300">
              {entradasMesDisplay}
            </p>
            <p className="mt-1 text-[10px] text-emerald-100/80">
              Entradas confirmadas no período.
            </p>
          </div>

          <div className="ag-card aurea-finance-card px-5 py-4 border border-[rgba(255,123,143,0.28)] bg-[radial-gradient(circle_at_top_right,rgba(255,123,143,0.10),transparent_26%),linear-gradient(180deg,rgba(38,18,18,0.96),rgba(15,9,9,0.98))] shadow-[0_14px_28px_rgba(0,0,0,0.30)]">
            <p className="aurea-finance-card-title text-[10px] text-red-200/90 uppercase tracking-[0.10em]">
              Saídas no mês
            </p>
            <p className="mt-1 text-lg font-semibold text-red-300">
              {saidasMesDisplay}
            </p>
            <p className="mt-1 text-[10px] text-red-100/80">
              Saídas efetivas registradas.
            </p>
          </div>

          <div className="ag-card aurea-finance-card px-5 py-4 flex flex-col justify-between border border-amber-500/14 bg-[radial-gradient(circle_at_top_right,rgba(212,175,55,0.10),transparent_24%),linear-gradient(180deg,rgba(16,42,55,0.96),rgba(10,24,34,0.98))] shadow-[0_14px_28px_rgba(0,0,0,0.30)]">
            <p className="aurea-finance-card-title text-[10px] text-amber-200/90 uppercase tracking-[0.10em]">
              Resultado do mês
            </p>
            <p className="mt-1 text-lg font-semibold">
              {resultadoMesDisplay}{!isDemoWallet && resultadoMesReal !== null ? ` (${resultadoLabel})` : ""}
            </p>
            <p className="mt-1 text-[10px] sm:text-[11px] text-[#D7D0BE]">
              Saldo líquido consolidado do período.
            </p>
          </div>
        </div>

        <div className="mt-2 flex flex-col md:flex-row md:items-center md:justify-between gap-2 text-[10px] text-[#D7D0BE]">
          <div>
            <span className="uppercase tracking-[0.16em] text-amber-300">
              Plano Essencial
            </span>
            <span className="ml-1 text-[#D7D0BE]">
              {" "}
              — Recursos avançados ficam nos planos Pro, Gold e Empresarial.
            </span>
          </div>
          <button
            type="button"
            onClick={() => (window.location.href = "/planos")}
            className="inline-flex items-center justify-center rounded-full border border-white/70 bg-amber-500/10 px-3 py-1 text-[10px] text-amber-100 hover:bg-amber-400/10 active:scale-[0.97] transition"
          >
            Explorar planos
          </button>
        </div>
      </div>


      <section className="space-y-3">
        <div>
          <p className="aurea-edge-label text-[10px] uppercase tracking-[0.16em] text-[#D4AF37]">
            Produtos da conta
          </p>
          <h3 className="mt-2 text-[1.35rem] sm:text-lg md:text-xl font-bold text-[#f4f8ff]">
            Aurea além do saldo
          </h3>
          <p className="mt-1 text-sm text-[#D7D0BE] max-w-3xl">
            Cartões, benefícios, objetivos financeiros e crescimento patrimonial
            na mesma carteira.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <article className="ag-card rounded-[22px] px-4 py-4 border border-amber-500/12 bg-[linear-gradient(180deg,rgba(16,42,55,0.96),rgba(10,24,34,0.98))]">
            <div className="inline-flex items-center rounded-full border border-amber-500/14 bg-amber-500/10 px-3 py-1 text-[10px] uppercase tracking-[0.12em] text-amber-200">
              Cartões
            </div>
            <h4 className="mt-3 text-base font-semibold text-[#f4f8ff]">
              Cartões Aurea
            </h4>
            <p className="mt-2 text-[11px] text-[#D7D0BE]">
              Virtual, físico e controle inteligente das compras da carteira.
            </p>
            <button
              type="button"
              onClick={() => handleServiceShortcut("cartoes")}
              className="mt-3 ag-btn-secondary px-3 py-2 text-[10px] uppercase tracking-[0.12em]"
            >
              Ver cartões
            </button>
          </article>

          <article className="ag-card rounded-[22px] px-4 py-4 border border-emerald-500/20 bg-[linear-gradient(180deg,rgba(8,34,34,0.96),rgba(7,22,22,0.98))]">
            <div className="inline-flex items-center rounded-full border border-emerald-500/28 bg-emerald-500/10 px-3 py-1 text-[10px] uppercase tracking-[0.12em] text-emerald-200">
              Objetivos
            </div>
            <h4 className="mt-3 text-base font-semibold text-[#f4f8ff]">
              Cofrinhos Aurea
            </h4>
            <p className="mt-2 text-[11px] text-[#D7D0BE]">
              Separe metas, organize reservas e acompanhe evolução por objetivo.
            </p>
            <button
              type="button"
              onClick={() => handleServiceShortcut("cofrinhos")}
              className="mt-3 ag-btn-secondary px-3 py-2 text-[10px] uppercase tracking-[0.12em]"
            >
              Abrir cofrinhos
            </button>
          </article>

          <article className="ag-card rounded-[22px] px-4 py-4 border border-amber-500/12 bg-[linear-gradient(180deg,rgba(16,42,55,0.96),rgba(10,24,34,0.98))]">
            <div className="inline-flex items-center rounded-full border border-amber-500/14 bg-amber-500/10 px-3 py-1 text-[10px] uppercase tracking-[0.12em] text-amber-200">
              Investimentos
            </div>
            <h4 className="mt-3 text-base font-semibold text-[#f4f8ff]">
              Crescimento financeiro
            </h4>
            <p className="mt-2 text-[11px] text-[#D7D0BE]">
              Área pensada para investimentos, renda e evolução patrimonial.
            </p>
            <button
              type="button"
              onClick={() => handleServiceShortcut("investimentos")}
              className="mt-3 ag-btn-secondary px-3 py-2 text-[10px] uppercase tracking-[0.12em]"
            >
              Ver investimentos
            </button>
          </article>

          <article className="ag-card rounded-[22px] px-4 py-4 border border-violet-400/20 bg-[linear-gradient(180deg,rgba(26,18,46,0.96),rgba(16,10,30,0.98))]">
            <div className="inline-flex items-center rounded-full border border-violet-400/28 bg-violet-500/10 px-3 py-1 text-[10px] uppercase tracking-[0.12em] text-violet-200">
              Benefícios
            </div>
            <h4 className="mt-3 text-base font-semibold text-[#f4f8ff]">
              Clube Aurea
            </h4>
            <p className="mt-2 text-[11px] text-[#D7D0BE]">
              Vantagens, condições especiais e serviços premium da carteira.
            </p>
            <button
              type="button"
              onClick={() => handleServiceShortcut("seguros_assistencias")}
              className="mt-3 ag-btn-secondary px-3 py-2 text-[10px] uppercase tracking-[0.12em]"
            >
              Ver benefícios
            </button>
          </article>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_0.95fr] gap-4 md:gap-5">
        <section className="ag-card rounded-[24px] px-4 py-5 sm:px-5 sm:py-6 border border-amber-500/12 bg-[linear-gradient(180deg,rgba(16,42,55,0.96),rgba(10,24,34,0.98))]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <p className="aurea-edge-label text-[10px] uppercase tracking-[0.16em] text-[#D4AF37]">
                Últimas atividades
              </p>
              <h3 className="mt-2 text-[1.35rem] sm:text-lg md:text-xl font-bold text-[#f4f8ff]">
                Ritmo recente da sua conta
              </h3>
            </div>
            <span className="inline-flex items-center rounded-full border border-amber-500/14 bg-amber-500/10 px-3 py-1 text-[10px] text-amber-200">
              Conta viva
            </span>
          </div>

          {homeRecentLoading ? (
            <p className="mt-4 text-sm text-[#D7D0BE]">
              Carregando as movimentações mais recentes da carteira...
            </p>
          ) : homeRecentItems && homeRecentItems.length > 0 ? (
            <div className="mt-4 space-y-3">
              {homeRecentItems.slice(0, 4).map((item, index) => {
                const rawValue = Number(
                  (item as any).valor ??
                    (item as any).amount ??
                    (item as any).value ??
                    0
                );
                const safeValue = Number.isFinite(rawValue) ? rawValue : 0;
                const tipo = String(
                  (item as any).tipo ??
                    (item as any).type ??
                    (item as any).kind ??
                    ""
                ).toLowerCase();

                const isOutput =
                  tipo.includes("envio") ||
                  tipo.includes("saida") ||
                  tipo.includes("send") ||
                  safeValue < 0;

                const descricao = String(
                  (item as any).descricao ??
                    (item as any).description ??
                    (isOutput ? "Saída PIX" : "Entrada PIX")
                );

                const dateRaw =
                  (item as any).created_at ??
                  (item as any).createdAt ??
                  (item as any).timestamp ??
                  (item as any).date ??
                  null;

                let activityAt = "Agora";
                if (dateRaw) {
                  const parsed = new Date(dateRaw);
                  if (!Number.isNaN(parsed.getTime())) {
                    activityAt = parsed.toLocaleString("pt-BR", {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    });
                  }
                }

                return (
                  <div
                    key={`${descricao}-${activityAt}-${index}`}
                    className="rounded-[18px] border border-amber-500/10 bg-[rgba(12,30,42,0.74)] px-4 py-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#f4f8ff]">
                          {descricao}
                        </p>
                        <p className="mt-1 text-[11px] text-[#B8AD95]">
                          {isOutput ? "Saída da carteira" : "Entrada na carteira"} • {activityAt}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-semibold ${
                          isOutput ? "text-rose-300" : "text-emerald-300"
                        }`}
                      >
                        {formatBRL(Math.abs(safeValue))}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="rounded-[18px] border border-amber-500/10 bg-[rgba(12,30,42,0.74)] px-4 py-4">
                <p className="text-sm font-semibold text-[#f4f8ff]">
                  Status operacional da conta
                </p>
                <p className="mt-1 text-[11px] text-[#B8AD95]">
                  {walletModeState === "real"
                    ? "Conta conectada ao parceiro financeiro e pronta para operar."
                    : walletModeState === "demo"
                      ? "Conta em demonstração. Nenhum valor exibido representa saldo financeiro real."
                      : walletModeState === "loading"
                        ? "Verificando o modo da conta. Nenhuma operação é liberada até a confirmação."
                        : "Modo não confirmado. Operações financeiras bloqueadas até a confirmação da carteira."}
                </p>
              </div>

              <div className="rounded-[18px] border border-amber-500/10 bg-[rgba(12,30,42,0.74)] px-4 py-4">
                <p className="text-sm font-semibold text-[#f4f8ff]">
                  Entradas e saídas do mês
                </p>
                <p className="mt-1 text-[11px] text-[#B8AD95]">
                  Entradas: {entradasMesDisplay} •
                  Saídas: {saidasMesDisplay}
                </p>
              </div>

              <div className="rounded-[18px] border border-amber-500/10 bg-[rgba(12,30,42,0.74)] px-4 py-4">
                <p className="text-sm font-semibold text-[#f4f8ff]">
                  Extrato em evolução
                </p>
                <p className="mt-1 text-[11px] text-[#B8AD95]">
                  As últimas movimentações reais vão aparecer aqui conforme a
                  carteira consolidar mais eventos de conta e PIX.
                </p>
              </div>
            </div>
          )}
        </section>

        <section className="ag-hero px-4 py-5 sm:px-5 sm:py-6 rounded-[28px] border border-amber-500/16 bg-[radial-gradient(circle_at_top_right,rgba(212,175,55,0.12),transparent_20%),linear-gradient(180deg,rgba(14,34,48,0.98),rgba(10,24,34,0.98))]">
          <p className="aurea-edge-label text-[10px] uppercase tracking-[0.16em] text-[#D4AF37]">
            Benefícios e crescimento
          </p>
          <h3 className="mt-2 text-[1.35rem] sm:text-lg md:text-xl font-bold text-[#f4f8ff]">
            Construa mais dentro da Aurea
          </h3>
          <p className="mt-2 text-sm text-[#D7D0BE]">
            A conta da Aurea não para em saldo e PIX. Ela evolui para benefícios,
            organização, reserva e crescimento financeiro real.
          </p>

          <div className="mt-4 space-y-3">
            <div className="rounded-[18px] border border-amber-500/10 bg-[rgba(12,30,42,0.62)] px-4 py-4">
              <p className="text-sm font-semibold text-[#f4f8ff]">
                Cartão virtual e físico
              </p>
              <p className="mt-1 text-[11px] text-[#B8AD95]">
                Compras, segurança e gestão do cartão no mesmo ecossistema.
              </p>
            </div>

            <div className="rounded-[18px] border border-emerald-500/18 bg-[rgba(8,34,34,0.40)] px-4 py-4">
              <p className="text-sm font-semibold text-[#f4f8ff]">
                Cofrinhos e metas
              </p>
              <p className="mt-1 text-[11px] text-[#B8AD95]">
                Organize reserva, objetivos e prioridades de forma visual.
              </p>
            </div>

            <div className="rounded-[18px] border border-amber-500/10 bg-[rgba(12,30,42,0.62)] px-4 py-4">
              <p className="text-sm font-semibold text-[#f4f8ff]">
                Investimentos e benefícios
              </p>
              <p className="mt-1 text-[11px] text-[#B8AD95]">
                Crescimento financeiro com vantagens da plataforma Aurea.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleServiceShortcut("cartoes")}
              className="ag-btn-primary px-4 py-2 text-[10px] uppercase tracking-[0.12em]"
            >
              Ver cartões
            </button>
            <button
              type="button"
              onClick={() => handleServiceShortcut("cofrinhos")}
              className="ag-btn-secondary px-4 py-2 text-[10px] uppercase tracking-[0.12em]"
            >
              Abrir cofrinhos
            </button>
            <button
              type="button"
              onClick={() => handleServiceShortcut("investimentos")}
              className="ag-btn-secondary px-4 py-2 text-[10px] uppercase tracking-[0.12em]"
            >
              Ver crescimento
            </button>
          </div>
        </section>
      </div>

      {/* Conta em foco */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
        <div className="rounded-2xl border border-amber-500/10 bg-[linear-gradient(180deg,rgba(12,30,42,0.96),rgba(8,22,30,0.98))] p-4 sm:p-5 md:p-5 overflow-hidden shadow-[0_18px_36px_rgba(2,8,20,0.26)]">
          <p className="aurea-edge-label text-[10px] uppercase tracking-[0.16em] text-amber-200/80">
            Conta em foco
          </p>
          <h3 className="mt-2 text-[1.35rem] sm:text-lg md:text-xl font-bold text-[#f4f8ff]">
            Visão rápida da sua carteira
          </h3>

          <div className="mt-4 space-y-2.5 text-[11px]">
            <div className="flex items-center justify-between rounded-xl border border-amber-500/8 bg-[rgba(12,30,42,0.54)] px-3 py-3">
              <span className="text-[#D7D0BE]">Status da conta</span>
              <span className={`font-medium ${walletModeState === "real" ? "text-emerald-300" : "text-amber-200"}`}>
                {walletModeState === "real"
                  ? "Parceiro real"
                  : walletModeState === "demo"
                  ? "Demonstração"
                  : walletModeState === "loading"
                  ? CARREGANDO
                  : "Não confirmado"}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-amber-500/8 bg-[rgba(12,30,42,0.46)] px-3 py-3">
              <span className="text-[#D7D0BE]">Resultado do mês</span>
              <span className={`font-medium ${resultadoMesReal !== null ? resultadoClass : "text-[#f4f8ff]"}`}>
                {resultadoMesDisplay}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-amber-500/8 bg-[rgba(12,30,42,0.46)] px-3 py-3">
              <span className="text-[#D7D0BE]">Projeção final</span>
              <span className="font-medium text-[#f4f8ff]">
                {forecastPrevisaoFimMesDisplay}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-amber-500/8 bg-[rgba(12,30,42,0.46)] px-3 py-3">
              <span className="text-[#D7D0BE]">Leitura IA 3.0</span>
              <span className="font-semibold text-[#D4AF37]">
                {forecastNivelDisplayLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-500/12 bg-[linear-gradient(180deg,rgba(14,34,48,0.96),rgba(10,24,34,0.98))] p-4 sm:p-5 md:p-5 overflow-hidden">
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="aurea-edge-label text-[10px] uppercase tracking-[0.16em] text-amber-200/80">
                Acessos úteis
              </p>
              <h3 className="mt-2 text-lg md:text-xl font-bold text-[#f4f8ff]">
                Continue sua operação
              </h3>
            </div>

            <button
              type="button"
              onClick={handleHomeInsight}
              disabled={pixInsightLoading}
              className="inline-flex items-center justify-center rounded-full border border-amber-500/24 bg-[linear-gradient(135deg,#C89B2D,#D4AF37)] px-3 py-1.5 text-[11px] font-semibold text-[#0E2230] shadow-[0_12px_24px_rgba(2,8,20,0.26)] hover:brightness-110 disabled:opacity-60"
            >
              {pixInsightLoading ? "Lendo..." : "Gerar insight"}
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => (onPixShortcut ? onPixShortcut("extrato") : handlePixShortcutFallback("extrato"))}
              className="ag-card rounded-[18px] px-3 py-3 min-h-[88px] text-left"
            >
              <span className="block text-[12px] sm:text-[13px] font-bold text-[#f4f8ff]">Extrato PIX</span>
              <span className="mt-1 block text-[10px] sm:text-[11px] text-[#D7D0BE]">Histórico da conta</span>
            </button>

            <button
              type="button"
              onClick={() => (onPixShortcut ? onPixShortcut("receber") : handlePixShortcutFallback("receber"))}
              className="ag-card rounded-[18px] px-3 py-3 min-h-[88px] text-left"
            >
              <span className="block text-[12px] sm:text-[13px] font-bold text-[#f4f8ff]">Cobrar</span>
              <span className="mt-1 block text-[10px] sm:text-[11px] text-[#D7D0BE]">QR Code e cobrança</span>
            </button>

            <button
              type="button"
              onClick={() => (window.location.href = "/planos")}
              className="ag-card rounded-[18px] px-3 py-3 min-h-[88px] text-left"
            >
              <span className="block text-[12px] sm:text-[13px] font-bold text-[#f4f8ff]">Planos</span>
              <span className="mt-1 block text-[10px] sm:text-[11px] text-[#D7D0BE]">Ver upgrades</span>
            </button>

            <button
              type="button"
              onClick={() => (onPixShortcut ? onPixShortcut("enviar") : handlePixShortcutFallback("enviar"))}
              className="ag-card rounded-[18px] px-3 py-3 min-h-[88px] text-left"
            >
              <span className="block text-[12px] sm:text-[13px] font-bold text-[#f4f8ff]">Enviar PIX</span>
              <span className="mt-1 block text-[10px] sm:text-[11px] text-[#D7D0BE]">Transferir agora</span>
            </button>
          </div>

          <div className="mt-4 rounded-xl border border-amber-500/10 bg-[rgba(10,20,40,0.58)] px-3 py-3">
            {pixInsightError ? (
              <p className="text-[11px] text-rose-300">{pixInsightError}</p>
            ) : pixInsight ? (
              <p className="text-[13px] text-[#B8AD95] whitespace-pre-line">{pixInsight}</p>
            ) : (
              <p className="text-[12px] text-[#D7D0BE]">
                A home agora fica focada em conta. PIX detalhado, gestão e módulos profundos ficam nas outras abas.
              </p>
            )}
          </div>
        </div>
      </div>


      {/* PIX Modals */}
      {pixSendOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-zinc-950 p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-amber-200">Enviar PIX</h3>
              <button
                className="text-[#D7D0BE] hover:text-zinc-200 text-sm"
                onClick={() => { setPixSendOpen(false); setPixSendErr(null); setPixSendOk(null); }}
              >
                Fechar
              </button>
            </div>

            <div className="mt-3 space-y-2">
              <input
                className="w-full rounded-xl bg-black/40 border border-zinc-700 px-3 py-2 text-sm text-[#f4f8ff] placeholder:text-zinc-600"
                placeholder="Destino (chave PIX / conta)"
                value={pixSendDest}
                onChange={(e) => setPixSendDest(e.target.value)}
              />
              <input
                className="w-full rounded-xl bg-black/40 border border-zinc-700 px-3 py-2 text-sm text-[#f4f8ff] placeholder:text-zinc-600"
                placeholder="Valor (ex: 10,50)"
                value={pixSendValor}
                onChange={(e) => setPixSendValor(e.target.value)}
                inputMode="decimal"
              />
              <input
                className="w-full rounded-xl bg-black/40 border border-zinc-700 px-3 py-2 text-sm text-[#f4f8ff] placeholder:text-zinc-600"
                placeholder="Mensagem (opcional)"
                value={pixSendMsg}
                onChange={(e) => setPixSendMsg(e.target.value)}
              />

              {pixSendErr && <p className="text-xs text-red-300">{pixSendErr}</p>}
              {pixSendOk && <p className="text-xs text-emerald-300">{pixSendOk}</p>}

              <button
                className="w-full rounded-xl bg-amber-500/90 hover:bg-amber-500 text-black font-semibold px-4 py-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={pixSendBusy || !pixSendDest || !pixSendValor}
                onClick={submitPixSend}
              >
                {pixSendBusy ? "Enviando..." : "Confirmar envio"}
              </button>
            </div>
          </div>
        </div>
      )}

      {pixExtratoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-amber-500/40 bg-zinc-950 p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-amber-200">Extrato PIX</h3>
              <button
                className="text-[#D7D0BE] hover:text-zinc-200 text-sm"
                onClick={() => { setPixExtratoOpen(false); setPixExtratoErr(null); }}
              >
                Fechar
              </button>
            </div>

            {pixExtratoBusy && <p className="mt-3 text-xs text-[#D7D0BE]">Carregando...</p>}
            {pixExtratoErr && <p className="mt-3 text-xs text-red-300">{pixExtratoErr}</p>}

            {!pixExtratoBusy && !pixExtratoErr && (
              <div className="mt-3 max-h-[70vh] overflow-auto space-y-2">
                {(pixExtratoItems || []).length === 0 ? (
                  <p className="text-xs text-[#D7D0BE]">Sem movimentações (ainda).</p>
                ) : (
                  (pixExtratoItems || []).map((it) => (
                    <div key={it.id} className="flex items-start justify-between gap-3 border-b border-zinc-800/70 pb-2">
                      <div className="min-w-0">
                        <p className="text-xs text-zinc-200">
                          <span className="text-[#D7D0BE]">#{it.id}</span> • {String(it.tipo || "").toUpperCase()}
                        </p>
                        {it.descricao && <p className="text-[12px] text-[#efe4cf] truncate">{it.descricao}</p>}
                      </div>
                      <div className="text-xs text-amber-200 whitespace-nowrap">
                        {formatBRL(Number(it.valor || 0))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

</section>
  );
}
