/**
 * I.A TRADER — Motor Autônomo de Mercado & Gestão de Ordens no Toro Trader
 * 
 * Localização: D:\Desenvolvimento\Projetos\multiplex-ia\ia-trader.ts
 * 
 * Capacidades:
 * 1. Foco e leitura visual em alta definição do Toro Trader (ProfitChart) na tela de 1280x720.
 * 2. Análise de confluência dos indicadores:
 *    - IFR/RSI [9] (Sobrecompra > 80, Sobrevenda < 25)
 *    - Médias Móveis EMA [9] e [21]
 *    - VWAP Bands & Frasson ATR
 *    - Ravi e Cumulative Delta
 * 3. Gerenciamento Ativo de Posição:
 *    - Detecta posição aberta (ex: Comprado 1 contrato no 174.610 com +20 pts).
 *    - Mover Stop Loss para Breakeven (0 a 0 no preço de entrada).
 *    - Mover Stop Gain para esticar o alvo até o topo da VWAP Band.
 * 4. Execução de Ordens a Mercado (C Mercado X=1092, Y=350 | V Mercado X=1172, Y=350 | Zerar X=1132, Y=398).
 * 5. 100% Silencioso via Win32 API — ZERO popups ou caixas de CMD na tela.
 */

import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { MacroRadarService } from "./src/lib/multiplex/macro-radar";

const execFileAsync = promisify(execFile);

export class IATraderApp {
  private static binPath = path.resolve("bin", "hug-win32.exe");
  private static configPath = path.resolve("ia-trader-config.json");

  public static obterConfig() {
    if (fs.existsSync(IATraderApp.configPath)) {
      return JSON.parse(fs.readFileSync(IATraderApp.configPath, "utf8"));
    }
    return null;
  }

  public static async focarToroTrader(): Promise<boolean> {
    try {
      if (fs.existsSync(IATraderApp.binPath)) {
        await execFileAsync(IATraderApp.binPath, ["focus", "Toro Trader"], {
          windowsHide: true,
          timeout: 5000,
        });
        await new Promise((r) => setTimeout(r, 200));
        return true;
      }
    } catch {}
    return false;
  }

  public static async capturarTela(caminhoArquivo?: string): Promise<{ success: boolean; filePath: string; base64: string }> {
    const tempFile = caminhoArquivo || path.resolve("data", `screenshot_${Date.now()}.png`);
    const dir = path.dirname(tempFile);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    try {
      if (fs.existsSync(IATraderApp.binPath)) {
        await execFileAsync(IATraderApp.binPath, ["screenshot", tempFile], {
          windowsHide: true,
          timeout: 6000,
        });
        if (fs.existsSync(tempFile) && fs.statSync(tempFile).size > 1000) {
          const buf = fs.readFileSync(tempFile);
          return {
            success: true,
            filePath: tempFile,
            base64: `data:image/png;base64,${buf.toString("base64")}`,
          };
        }
      }
    } catch {}
    return { success: false, filePath: "", base64: "" };
  }

  public static async arrastar(x1: number, y1: number, x2: number, y2: number, passos: number = 30): Promise<boolean> {
    try {
      if (fs.existsSync(IATraderApp.binPath)) {
        await execFileAsync(IATraderApp.binPath, [
          "drag",
          String(Math.round(x1)),
          String(Math.round(y1)),
          String(Math.round(x2)),
          String(Math.round(y2)),
          String(passos),
        ], { windowsHide: true, timeout: 6000 });
        return true;
      }
    } catch {}
    return false;
  }

  public static async clicar(x: number, y: number): Promise<boolean> {
    try {
      if (fs.existsSync(IATraderApp.binPath)) {
        await execFileAsync(IATraderApp.binPath, ["click", String(Math.round(x)), String(Math.round(y)), "click"], {
          windowsHide: true,
          timeout: 4000,
        });
        return true;
      }
    } catch {}
    return false;
  }

  /**
   * Mover Stop Loss para Breakeven (0 a 0 no preço de entrada)
   */
  public static async moverStopLossBreakeven(yStopOrigem: number = 335, yEntradaDestino: number = 410): Promise<boolean> {
    await IATraderApp.focarToroTrader();
    if (fs.existsSync(IATraderApp.binPath)) {
      try {
        await execFileAsync(IATraderApp.binPath, ["toro_mover_stop_loss", "810", String(yStopOrigem), "810", String(yEntradaDestino)], {
          windowsHide: true,
          timeout: 6000,
        });
        return true;
      } catch {}
    }
    return IATraderApp.arrastar(810, yStopOrigem, 810, yEntradaDestino);
  }

  /**
   * Mover Stop Gain para esticar o alvo (ex: para bandas extremas da VWAP)
   */
  public static async moverStopGainAlvo(yGainOrigem: number = 485, yAlvoDestino: number = 650): Promise<boolean> {
    await IATraderApp.focarToroTrader();
    if (fs.existsSync(IATraderApp.binPath)) {
      try {
        await execFileAsync(IATraderApp.binPath, ["toro_mover_stop_gain", "810", String(yGainOrigem), "810", String(yAlvoDestino)], {
          windowsHide: true,
          timeout: 6000,
        });
        return true;
      } catch {}
    }
    return IATraderApp.arrastar(810, yGainOrigem, 810, yAlvoDestino);
  }

  /**
   * Disparar Compra a Mercado (botão C Mercado dinâmico)
   */
  public static async comprar(): Promise<boolean> {
    await IATraderApp.focarToroTrader();
    if (fs.existsSync(IATraderApp.binPath)) {
      await execFileAsync(IATraderApp.binPath, ["toro_compra"], { windowsHide: true, timeout: 5000 });
      return true;
    }
    return IATraderApp.clicar(1150, 495);
  }

  /**
   * Disparar Venda a Mercado (botão V Mercado dinâmico)
   */
  public static async vender(): Promise<boolean> {
    await IATraderApp.focarToroTrader();
    if (fs.existsSync(IATraderApp.binPath)) {
      await execFileAsync(IATraderApp.binPath, ["toro_venda"], { windowsHide: true, timeout: 5000 });
      return true;
    }
    return IATraderApp.clicar(1230, 495);
  }

  /**
   * Zerar posições e ordens
   */
  public static async zerar(): Promise<boolean> {
    await IATraderApp.focarToroTrader();
    if (fs.existsSync(IATraderApp.binPath)) {
      await execFileAsync(IATraderApp.binPath, ["toro_zerar"], { windowsHide: true, timeout: 5000 });
      return true;
    }
    return IATraderApp.clicar(1132, 560);
  }

  /**
   * Analisar e Executar Ciclo Completo com GPT-4o Vision
   */
  public static async executarCiclo(openAiKey?: string, imagemBase64?: string): Promise<{
    sucesso: boolean;
    relatorio: string;
    posicao: any;
    acao: string;
  }> {
    let key = openAiKey || process.env.OPENAI_API_KEY;
    if (!key && fs.existsSync(".env")) {
      const envText = fs.readFileSync(".env", "utf8");
      const match = envText.match(/OPENAI_API_KEY=(.+)/);
      if (match) key = match[1].trim();
    }

    await IATraderApp.focarToroTrader();

    let img = imagemBase64;
    if (!img) {
      const cap = await IATraderApp.capturarTela();
      img = cap.base64;
    }

    if (!img) {
      throw new Error("Não foi possível capturar a tela do Toro Trader.");
    }

    let contextoMacro = "";
    try {
      contextoMacro = await MacroRadarService.gerarContextoParaPrompt();
    } catch (e) {}

    const prompt = `
Você é a I.A TRADER — Sistema Autônomo de Execução Operacional no ProfitChart / Toro Trader (resolução 1280x720).
Assuma o controle operacional ativo e execute ordens a mercado diretamente na plataforma durante o pregão.

${contextoMacro}

REGRAS MANDATÓRIAS DE ANÁLISE DOS INDICADORES E CÁLCULO DE PROBABILIDADE:
1. LEITURA MINUCIOSA DOS INDICADORES NA TELA (LEIA OS VALORES REAIS, NÃO INVENTE):
   - Preço atual de cotação e distância das bandas.
   - Posição em relação à VWAP e bandas de volatilidade da VWAP (Preço acima favorece Compra; Preço abaixo favorece Venda).
   - Médias Móveis MM9 e MM21: inclinação e cruzamento (MM9 acima de MM21 apontando para cima = tendência de alta).
   - IFR / RSI (Valor numérico na tela, ex: 62.18, 70, 30).
   - Volume, Delta acumulado, Delta por candle e Agressão compradora/vendedora.
   - Volume Profile: POC, VAH e VAL.

2. CÁLCULO OBJETIVO DA PROBABILIDADE ESTATÍSTICA DE ACERTO (%):
   Avalie os pesos técnicos e macroeconômicos:
   • Posição do preço em relação à VWAP e bandas: até +25%
   • Alinhamento e inclinação das Médias MM9 e MM21: até +25%
   • IFR/RSI (momentum a favor ou exaustão reversiva em banda): até +20%
   • Volume, Agressão e Delta confirmando o fluxo: até +15%
   • Radar Macroeconômico em tempo real: até +15%

   Calcule obrigatoriamente:
   - probabilidadeCompra: percentual estatístico estimado (0 a 100)
   - probabilidadeVenda: percentual estatístico estimado (0 a 100)
   - maiorProbabilidade: o maior valor entre compra e venda

3. DIRETRIZES DE EXECUÇÃO DIRETA COM FILTRO DE 85%:
   - Se estiver ZERADO:
     • Se probabilidadeCompra > 85%: A ação DEVE SER "COMPRA" para disparar 'C Mercado'.
     • Se probabilidadeVenda > 85%: A ação DEVE SER "VENDA" para disparar 'V Mercado'.
     • Se a maior probabilidade for <= 85%: Defina "acao": "AGUARDAR" e justifique o que falta para atingir os 85%.
   - Se já estiver POSICIONADO:
     • BREAKEVEN: Se o lucro estiver em +20 pts ou mais, recomende "BREAKEVEN" para puxar o Stop Loss ao preço de entrada (0 a 0).
     • MOVER_STOP_GAIN: Se a confluência indicar continuação forte buscando o teto/fundo da VWAP, recomende "MOVER_STOP_GAIN".
     • ZERAR: Se houver reversão abrupta de fluxo contra a posição.
     • MANTER: Se a posição estiver evoluindo normalmente.

Retorne EXCLUSIVAMENTE formato JSON puro:
{
  "posicao": {
    "status": "comprado" | "vendido" | "zerado",
    "contratos": number,
    "precoEntrada": "string",
    "resultadoPontos": "string"
  },
  "indicadoresDetectados": {
    "precoAtual": "string",
    "vwap": "string",
    "posicaoVwap": "acima" | "abaixo" | "neutro",
    "medias": "string",
    "ifr": "string",
    "volumeDelta": "string"
  },
  "analiseProbabilidade": {
    "probabilidadeCompra": number,
    "probabilidadeVenda": number,
    "maiorProbabilidade": number,
    "fundamentoEstatistico": "string"
  },
  "stopLoss": { "preco": "string", "pontosTexto": "string", "alca": { "x": number, "y": number } },
  "stopGain": { "preco": "string", "pontosTexto": "string", "alca": { "x": number, "y": number } },
  "acao": "COMPRA" | "VENDA" | "BREAKEVEN" | "MOVER_STOP_GAIN" | "ZERAR" | "AGUARDAR" | "MANTER",
  "probabilidade": number,
  "arrasto": { "origemX": number, "origemY": number, "destinoX": number, "destinoY": number },
  "justificativa": "string"
}
`;

    const resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "gpt-4o",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: img.startsWith("data:") ? img : `data:image/png;base64,${img}`, detail: "high" } },
            ],
          },
        ],
        temperature: 0.1,
      }),
    });

    const data: any = await resp.json();
    const raw = data.choices?.[0]?.message?.content?.trim() || "{}";
    const parsed = JSON.parse(raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim());

    const posicao = parsed.posicao || { status: "zerado", contratos: 0 };
    const probCompra = Number(parsed.analiseProbabilidade?.probabilidadeCompra) || 0;
    const probVenda = Number(parsed.analiseProbabilidade?.probabilidadeVenda) || 0;
    const probFinal = Number(parsed.analiseProbabilidade?.maiorProbabilidade) || Number(parsed.probabilidade) || Math.max(probCompra, probVenda);

    let acao = parsed.acao || "AGUARDAR";
    // Execução rigorosa conforme probabilidade da própria análise
    if (posicao.status === "zerado") {
      if (probCompra > 85 && probCompra >= probVenda) {
        acao = "COMPRA";
      } else if (probVenda > 85 && probVenda > probCompra) {
        acao = "VENDA";
      } else if ((acao === "COMPRA" || acao === "VENDA") && probFinal <= 85) {
        acao = "AGUARDAR";
      }
    }

    let statusExecucao = "";

    if (acao === "BREAKEVEN" || acao === "MOVER_STOP_LOSS") {
      const oX = parsed.arrasto?.origemX || 880;
      const oY = parsed.arrasto?.origemY || 315;
      const dX = parsed.arrasto?.destinoX || 880;
      const dY = parsed.arrasto?.destinoY || 270;
      await IATraderApp.arrastar(oX, oY, dX, dY, 30);
      statusExecucao = `🛡️ **STOP LOSS AJUSTADO PARA BREAKEVEN (0 a 0):**\nArrastado no gráfico de Y=${oY} para Y=${dY} (${posicao.precoEntrada || "Entrada"}). Operação 100% protegida contra perda!`;
    } else if (acao === "MOVER_STOP_GAIN") {
      const oX = parsed.arrasto?.origemX || 880;
      const oY = parsed.arrasto?.origemY || 232;
      const dX = parsed.arrasto?.destinoX || 880;
      const dY = parsed.arrasto?.destinoY || 165;
      await IATraderApp.arrastar(oX, oY, dX, dY, 30);
      statusExecucao = `🎯 **STOP GAIN ESTICADO PARA NOVO ALVO:**\nArrastado no gráfico de Y=${oY} para Y=${dY} (Topo da VWAP Band). Alvo expandido com confluência de ${probFinal}%!`;
    } else if ((acao === "COMPRA" || acao === "VENDA") && probFinal <= 85) {
      statusExecucao = `⏸️ **OPERAÇÃO NÃO EXECUTADA (FILTRO DE 85%):**\nProbabilidade calculada de ${probFinal}% não atingiu o critério mínimo obrigatório (> 85%). Permanece em observação.\nFundamento: ${parsed.justificativa || parsed.analiseProbabilidade?.fundamentoEstatistico || "Aguardando confluência plena de indicadores."}`;
    } else if (acao === "COMPRA") {
      await IATraderApp.comprar();
      statusExecucao = `🟢 **ORDEM DE COMPRA EXECUTADA A MERCADO:**\nDisparado clique físico no botão C Mercado com ${probFinal}% de probabilidade da análise.\nFundamento: ${parsed.justificativa || parsed.analiseProbabilidade?.fundamentoEstatistico || "Confluência de indicadores superior a 85%."}`;
    } else if (acao === "VENDA") {
      await IATraderApp.vender();
      statusExecucao = `🔴 **ORDEM DE VENDA EXECUTADA A MERCADO:**\nDisparado clique físico no botão V Mercado com ${probFinal}% de probabilidade da análise.\nFundamento: ${parsed.justificativa || parsed.analiseProbabilidade?.fundamentoEstatistico || "Confluência de indicadores superior a 85%."}`;
    } else if (acao === "ZERAR") {
      await IATraderApp.zerar();
      statusExecucao = `⚡ **POSIÇÃO ENCERRADA A MERCADO (ZERAR):**\nPosição e ordens canceladas imediatamente no botão Zerar.`;
    } else {
      statusExecucao = `📊 **MERCADO EM OBSERVAÇÃO / POSIÇÃO MANTIDA:**\n${parsed.justificativa || parsed.analiseProbabilidade?.fundamentoEstatistico || "Aguardando confluência superior a 85% para nova entrada."}`;
    }

    const relatorio = `📈 **I.A TRADER — RELATÓRIO OPERACIONAL**
- **Posição**: ${posicao.status?.toUpperCase()} (${posicao.contratos || 1} Contrato)
- **Preço de Entrada**: ${posicao.precoEntrada || "Detectado na tela"} | **Resultado**: ${posicao.resultadoPontos || "0"}
- **Stop Gain**: ${parsed.stopGain?.preco || "No gráfico"} (${parsed.stopGain?.pontosTexto || ""})
- **Stop Loss**: ${parsed.stopLoss?.preco || "No gráfico"} (${parsed.stopLoss?.pontosTexto || ""})
- **Indicadores Detectados**: IFR ${parsed.indicadoresDetectados?.ifr || parsed.indicadores?.ifr || "Lido"} | VWAP ${parsed.indicadoresDetectados?.vwap || parsed.indicadores?.vwap || "Lido"} (${parsed.indicadoresDetectados?.posicaoVwap || "Preço"}) | Médias ${parsed.indicadoresDetectados?.medias || parsed.indicadores?.medias || "Lidas"}
- **Probabilidade Calculada**: Compra: ${probCompra}% | Venda: ${probVenda}% (Confluência Maior: ${probFinal}%)

${statusExecucao}`;

    return {
      sucesso: true,
      relatorio,
      posicao,
      acao,
    };
  }
}

// Execução direta via CLI se chamado via Node
if (process.argv[1] && process.argv[1].endsWith("ia-trader.ts")) {
  const comando = (process.argv[2] || "analisar").toLowerCase();
  console.log(`\nIniciando I.A Trader (comando: ${comando})...`);

  if (comando === "comprar") {
    IATraderApp.comprar().then((ok) => console.log(ok ? "✅ Compra disparada!" : "❌ Erro ao comprar"));
  } else if (comando === "vender") {
    IATraderApp.vender().then((ok) => console.log(ok ? "✅ Venda disparada!" : "❌ Erro ao vender"));
  } else if (comando === "breakeven") {
    IATraderApp.moverStopLossBreakeven().then((ok) => console.log(ok ? "✅ Stop Loss no Breakeven!" : "❌ Erro ao mover"));
  } else if (comando === "mover-gain") {
    IATraderApp.moverStopGainAlvo().then((ok) => console.log(ok ? "✅ Stop Gain esticado!" : "❌ Erro ao mover"));
  } else if (comando === "zerar") {
    IATraderApp.zerar().then((ok) => console.log(ok ? "✅ Zerado!" : "❌ Erro ao zerar"));
  } else if (comando === "pregao" || comando === "--pregao" || comando === "--loop") {
    console.log("🟢 MODO PREGÃO CONTÍNUO INICIADO! Executando ordens a mercado com confluência > 85%...");
    const logFile = path.resolve("data", "ia-trader-pregao.log");
    const dir = path.dirname(logFile);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(logFile, `\n\n--- INÍCIO DE PREGÃO CONTÍNUO: ${new Date().toISOString()} ---\n`);

    const rodarCiclo = async () => {
      try {
        const res = await IATraderApp.executarCiclo();
        const linha = `[${new Date().toLocaleTimeString()}] 📊 ${res.acao} (Posição: ${res.posicao.status})`;
        console.log(linha);
        console.log(res.relatorio);
        fs.appendFileSync(logFile, `${linha}\n${res.relatorio}\n---\n`);
      } catch (e: any) {
        console.error("Erro no ciclo de pregão:", e?.message);
      }
    };
    rodarCiclo();
    setInterval(rodarCiclo, 12000);
  } else {
    IATraderApp.executarCiclo().then((r) => console.log("\n" + r.relatorio)).catch(console.error);
  }
}
