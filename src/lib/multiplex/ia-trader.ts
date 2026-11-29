/**
 * I.A TRADER — Motor Autônomo de Análise e Execução Operacional de Mercado
 * 
 * Funcionalidades:
 * 1. Análise Visual de Gráficos e Indicadores (GPT-4o Vision):
 *    - Leitura de Preço, Candles, Médias Móveis (EMA 9 e 21), IFR/RSI, VWAP Bands, Frasson ATR e Delta.
 * 2. Detecção e Gerenciamento de Posições Abertas no Toro Trader (ProfitChart):
 *    - Detecta se está Comprado, Vendido ou Zerado.
 *    - Identifica a linha de entrada, pontos ganhos/perdidos e alças de ordem.
 * 3. Mover Stop Loss & Mover Stop Gain com Precisão Cirúrgica:
 *    - Arrasta o Stop Loss para o Breakeven (0 a 0) ou Trailing Stop para proteger lucros.
 *    - Arrasta o Stop Gain para alvos matemáticos esticados (ex: topos de bandas VWAP / projeções).
 * 4. Execução de Ordens a Mercado:
 *    - Compra a Mercado ('C Mercado') X=1092, Y=350.
 *    - Venda a Mercado ('V Mercado') X=1172, Y=350.
 *    - Zerar Imediato ('Zerar' / 'Cancelar ordens + Zerar' / Ctrl+Z) X=1132, Y=398.
 * 5. Execução 100% Silenciosa via Win32 API sem caixas de CMD.
 */

import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { MacroRadarService } from "./macro-radar";
import { DesktopVisionAutomation } from "./desktop-vision-automation";

const execFileAsync = promisify(execFile);

export interface DetalhesPosicaoTrader {
  posicionado: boolean;
  tipoPosicao: "comprado" | "vendido" | "zerado";
  contratos: number;
  precoEntrada?: string;
  pontosAtuais?: string;
  stopGainAtual?: { preco?: string; pontos?: string; x?: number; y?: number };
  stopLossAtual?: { preco?: string; pontos?: string; x?: number; y?: number };
}

export interface AcaoIATrader {
  tipo: "COMPRA_MERCADO" | "VENDA_MERCADO" | "MOVER_STOP_LOSS" | "MOVER_STOP_GAIN" | "BREAKEVEN" | "ZERAR" | "MANTER";
  justificativa: string;
  probabilidadeAcerto: number;
  origemArrasto?: { x: number; y: number };
  destinoArrasto?: { x: number; y: number };
  novoPrecoAlvo?: string;
}

export interface ResultadoCicloIATrader {
  sucesso: boolean;
  mensagem: string;
  posicao: DetalhesPosicaoTrader;
  acaoExecutada?: AcaoIATrader;
  screenshotBase64?: string;
}

/**
 * TRAVA ANTI-LOOPING MANDATÓRIA (Circuit Breaker)
 * Impede reentrância, ciclos infinitos, execuções consecutivas descontroladas e disparos repetitivos.
 */
export class TravaAntiLooping {
  private static emExecucao: boolean = false;
  private static ultimoTimestamp: number = 0;
  private static execucoesConsecutivas: number = 0;
  private static readonly LIMITE_MAXIMO_CONSECUTIVO: number = 1; // Máximo 1 ciclo por comando do usuário
  private static readonly COOLDOWN_MS: number = 4000;

  public static podeExecutar(): { permitido: boolean; motivo?: string } {
    const agora = Date.now();
    if (TravaAntiLooping.emExecucao) {
      return {
        permitido: false,
        motivo: "TRAVA ANTI-LOOPING ATIVA: Uma análise já está sendo processada. Bloqueio de concorrência ativado.",
      };
    }
    if (agora - TravaAntiLooping.ultimoTimestamp < TravaAntiLooping.COOLDOWN_MS) {
      return {
        permitido: false,
        motivo: `TRAVA ANTI-LOOPING ATIVA: Respeitando cooldown de segurança (${Math.ceil((TravaAntiLooping.COOLDOWN_MS - (agora - TravaAntiLooping.ultimoTimestamp)) / 1000)}s).`,
      };
    }
    if (TravaAntiLooping.execucoesConsecutivas >= TravaAntiLooping.LIMITE_MAXIMO_CONSECUTIVO) {
      return {
        permitido: false,
        motivo: "TRAVA ANTI-LOOPING DISPARADA: Execução concluída. O robô foi pausado para evitar loops automáticos desnecessários. Aguarde nova ordem explícita.",
      };
    }
    return { permitido: true };
  }

  public static iniciar(): void {
    TravaAntiLooping.emExecucao = true;
    TravaAntiLooping.ultimoTimestamp = Date.now();
    TravaAntiLooping.execucoesConsecutivas++;
  }

  public static finalizar(): void {
    TravaAntiLooping.emExecucao = false;
  }

  public static resetar(): void {
    TravaAntiLooping.emExecucao = false;
    TravaAntiLooping.execucoesConsecutivas = 0;
    TravaAntiLooping.ultimoTimestamp = 0;
  }
}

export class IATrader {
  private static RESOLUTION_WIDTH = 1280;
  private static RESOLUTION_HEIGHT = 720;
  private static timerPregao: NodeJS.Timeout | null = null;
  public static pregaoAtivo: boolean = false;
  public static ultimoRelatorio: string = "";

  /**
   * Executa UMA ÚNICA inspeção pontual com Trava Anti-Looping (SEM loops automáticos)
   */
  public static async iniciarPregaoContinuo(openAiKey: string): Promise<string> {
    // Cancela qualquer timer prévio para NUNCA criar loops descontrolados
    IATrader.pararPregaoContinuo();
    TravaAntiLooping.resetar();

    const res = await IATrader.executarCicloOperacional(openAiKey);
    return res.mensagem;
  }

  /**
   * Pausa imediatamente e cancela qualquer ciclo ou timer
   */
  public static pararPregaoContinuo(): string {
    IATrader.pregaoAtivo = false;
    if (IATrader.timerPregao) {
      clearInterval(IATrader.timerPregao);
      IATrader.timerPregao = null;
    }
    TravaAntiLooping.resetar();
    return "🛑 **MODO OPERACIONAL E MONITORAMENTO INTERROMPIDOS IMEDIATAMENTE.** Trava anti-looping resetada e sistema em pausa total.";
  }

  /**
   * 1. Executa Drag and Drop de ordens no gráfico de forma nativa e silenciosa
   */
  public static async arrastarOrdem(x1: number, y1: number, x2: number, y2: number, passos: number = 25): Promise<boolean> {
    const binPath = path.resolve("bin", "hug-win32.exe");
    if (fs.existsSync(binPath)) {
      try {
        await execFileAsync(binPath, [
          "drag",
          String(Math.round(x1)),
          String(Math.round(y1)),
          String(Math.round(x2)),
          String(Math.round(y2)),
          String(passos),
        ], { windowsHide: true, timeout: 6000 });
        return true;
      } catch {}
    }

    // Fallback via automação desktop
    const res = await DesktopVisionAutomation.arrastarMouse(x1, y1, x2, y2, passos);
    return res.success;
  }

  /**
   * 2. Traz o Toro Trader para a tela cheia e captura a tela atualizada
   */
  public static async capturarTelaToro(): Promise<{ success: boolean; base64: string }> {
    await DesktopVisionAutomation.focarJanela("Toro Trader");
    await new Promise((r) => setTimeout(r, 250));
    const cap = await DesktopVisionAutomation.capturarTela();
    return { success: cap.success, base64: cap.base64 || "" };
  }

  /**
   * 3. Análise Multimodal de Visão com GPT-4o para inspeção de ordens e indicadores
   */
  public static async inspecionarTelaEOrdens(openAiKey: string, imagemBase64?: string): Promise<{
    posicao: DetalhesPosicaoTrader;
    indicadores: {
      ifr: string;
      medias: string;
      vwapBand: string;
      tendencia: string;
    };
    acaoRecomendada: AcaoIATrader;
  }> {
    let img = imagemBase64;
    if (!img) {
      const cap = await IATrader.capturarTelaToro();
      img = cap.base64;
    }

    if (!img) {
      throw new Error("Não foi possível obter imagem da tela do Toro Trader.");
    }

    let contextoMacro = "";
    try {
      contextoMacro = await MacroRadarService.gerarContextoParaPrompt();
    } catch (e) {}

    const prompt = `
Você é a I.A TRADER — Motor Avançado de Execução e Gestão de Posições no ProfitChart / Toro Trader (resolução 1280x720).
Analise a tela com precisão cirúrgica de trading institucional cruzando rigorosamente os dados da tela com o Radar Macroeconômico.

${contextoMacro}

IDENTIFIQUE NA TELA:
1. Posição Atual:
   - Está Comprado, Vendido ou Zerado?
   - Preço de entrada (linha horizontal amarela ou caixa de posição como "Comprado 1 | 20,00 pts").
   - Quantidade de contratos (ex: 1).
   - Resultado atual em pontos (ex: +20,00 pts, +150,00 pts, -50,00 pts).
2. Linha e Alça do Stop Gain (se posicionado):
   - Alça de "Venda 1" (se comprado) ou "Compra 1" (se vendido) com caixa verde (ex: "200,00 pts" no preço 174.790).
   - Coordenadas de tela X, Y estimadas no gráfico (geralmente X entre 800 e 950).
3. Linha e Alça do Stop Loss (se posicionado):
   - Alça de "Venda Stop 1" ou "Compra Stop 1" com caixa vermelha (ex: "-200,00 pts" no preço 174.390).
   - Coordenadas de tela X, Y estimadas no gráfico.
4. Indicadores Técnicos:
   - IFR/RSI (ex: 96,21 = sobrecompra extrema; < 25 = sobrevenda extrema).
   - VWAP Bands: Linha central, Banda superior e Banda inferior.
   - Frasson ATR e Ravi.
   - Médias Móveis: Distanciamento do preço em relação à EMA 9 e 21.
5. DECISÃO DE EXECUÇÃO DE ALTA PROBABILIDADE (> 75%):
   - Se já estiver posicionado com ganho (ex: +20 pts ou mais):
     • BREAKEVEN / MOVER_STOP_LOSS: Proteger a operação no 0 a 0 (preço de entrada) para anular o risco de perda.
     • MOVER_STOP_GAIN: Esticar o alvo para o teto da VWAP Band ou nível de máxima se o fluxo for favorável (probabilidade > 75%).
   - Se estiver Zerado:
     • COMPRA_MERCADO (se suporte/IFR sobrevendido < 25 ou confluência de médias/banda inferior com probabilidade calculada >= 75%).
     • VENDA_MERCADO (se resistência/IFR sobrecomprado > 80 ou topo de bandas com probabilidade calculada >= 75%).
   - Se houver reversão contrária agressiva:
     • ZERAR para encerrar a mercado imediatamente.

Retorne EXCLUSIVAMENTE formato JSON puro:
{
  "posicao": {
    "posicionado": boolean,
    "tipoPosicao": "comprado" | "vendido" | "zerado",
    "contratos": number,
    "precoEntrada": "string",
    "pontosAtuais": "string",
    "stopGainAtual": { "preco": "string", "pontos": "string", "x": number, "y": number },
    "stopLossAtual": { "preco": "string", "pontos": "string", "x": number, "y": number }
  },
  "indicadores": {
    "ifr": "string",
    "medias": "string",
    "vwapBand": "string",
    "tendencia": "string"
  },
  "acaoRecomendada": {
    "tipo": "COMPRA_MERCADO" | "VENDA_MERCADO" | "MOVER_STOP_LOSS" | "MOVER_STOP_GAIN" | "BREAKEVEN" | "ZERAR" | "MANTER",
    "justificativa": "string",
    "probabilidadeAcerto": number,
    "origemArrasto": { "x": number, "y": number },
    "destinoArrasto": { "x": number, "y": number },
    "novoPrecoAlvo": "string"
  }
}
`;

    const resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openAiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              {
                type: "image_url",
                image_url: {
                  url: img.startsWith("data:") ? img : `data:image/png;base64,${img}`,
                  detail: "high",
                },
              },
            ],
          },
        ],
        temperature: 0.1,
      }),
    });

    if (!resp.ok) {
      throw new Error(`Erro na visão computacional da I.A Trader: ${await resp.text()}`);
    }

    const data = await resp.json();
    const rawContent = data.choices?.[0]?.message?.content?.trim() || "";
    const cleanJson = rawContent.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

    return JSON.parse(cleanJson);
  }

  /**
   * 4. Executa a Ação Operacional Recomendada na Tela Física com Trava Anti-Looping
   */
  public static async executarCicloOperacional(openAiKey: string, imagemBase64?: string): Promise<ResultadoCicloIATrader> {
    const checagemLoop = TravaAntiLooping.podeExecutar();
    if (!checagemLoop.permitido) {
      return {
        sucesso: false,
        mensagem: `🛑 **${checagemLoop.motivo}**`,
        posicao: { posicionado: false, tipoPosicao: "zerado", contratos: 0 },
      };
    }

    TravaAntiLooping.iniciar();
    try {
      const { posicao, indicadores, acaoRecomendada } = await IATrader.inspecionarTelaEOrdens(openAiKey, imagemBase64);

      let msgExecucao = "";

      if (acaoRecomendada.tipo === "BREAKEVEN" || acaoRecomendada.tipo === "MOVER_STOP_LOSS") {
        // Coordenadas padrão de arrasto do Stop Loss se não fornecidas
        const origemX = acaoRecomendada.origemArrasto?.x || posicao.stopLossAtual?.x || 880;
        const origemY = acaoRecomendada.origemArrasto?.y || posicao.stopLossAtual?.y || 315;
        const destinoX = acaoRecomendada.destinoArrasto?.x || origemX;
        const destinoY = acaoRecomendada.destinoArrasto?.y || 270; // nível de breakeven / entrada

        await IATrader.arrastarOrdem(origemX, origemY, destinoX, destinoY, 30);
        msgExecucao = `🛡️ **STOP LOSS AJUSTADO (BREAKEVEN / PROTEÇÃO DE LUCRO):**\nArrastado no gráfico de Y=${origemY} para Y=${destinoY} (${acaoRecomendada.novoPrecoAlvo || "Preço de Entrada"}). Operação com risco de perda financeira anulado!`;
      } else if (acaoRecomendada.tipo === "MOVER_STOP_GAIN") {
        const origemX = acaoRecomendada.origemArrasto?.x || posicao.stopGainAtual?.x || 880;
        const origemY = acaoRecomendada.origemArrasto?.y || posicao.stopGainAtual?.y || 232;
        const destinoX = acaoRecomendada.destinoArrasto?.x || origemX;
        const destinoY = acaoRecomendada.destinoArrasto?.y || 165; // esticar para teto da VWAP

        await IATrader.arrastarOrdem(origemX, origemY, destinoX, destinoY, 30);
        msgExecucao = `🎯 **STOP GAIN ESTICADO / BUSCA DE ALVO EXPANDIDO:**\nArrastado no gráfico de Y=${origemY} para Y=${destinoY} (${acaoRecomendada.novoPrecoAlvo || "Topo da Banda VWAP"}). Alvo maximizado com probabilidade calculada de ${acaoRecomendada.probabilidadeAcerto}%!`;
      } else if (acaoRecomendada.tipo === "COMPRA_MERCADO") {
        if (acaoRecomendada.probabilidadeAcerto <= 75) {
          msgExecucao = `⏸️ **OPERAÇÃO NÃO EXECUTADA (FILTRO DE 75%):**\nProbabilidade calculada de ${acaoRecomendada.probabilidadeAcerto}% não atingiu o critério mínimo obrigatório (> 75%). Permanece em observação.\nFundamento: ${acaoRecomendada.justificativa}`;
        } else {
          const binPath = path.resolve("bin", "hug-win32.exe");
          await execFileAsync(binPath, ["toro_compra"], { windowsHide: true, timeout: 6000 });
          msgExecucao = `🟢 **ORDEM DE COMPRA EXECUTADA A MERCADO:**\nDisparado clique físico no botão **C Mercado** com ${acaoRecomendada.probabilidadeAcerto}% de probabilidade de acerto.\nFundamento: ${acaoRecomendada.justificativa}`;
        }
      } else if (acaoRecomendada.tipo === "VENDA_MERCADO") {
        if (acaoRecomendada.probabilidadeAcerto <= 75) {
          msgExecucao = `⏸️ **OPERAÇÃO NÃO EXECUTADA (FILTRO DE 75%):**\nProbabilidade calculada de ${acaoRecomendada.probabilidadeAcerto}% não atingiu o critério mínimo obrigatório (> 75%). Permanece em observação.\nFundamento: ${acaoRecomendada.justificativa}`;
        } else {
          const binPath = path.resolve("bin", "hug-win32.exe");
          await execFileAsync(binPath, ["toro_venda"], { windowsHide: true, timeout: 6000 });
          msgExecucao = `🔴 **ORDEM DE VENDA EXECUTADA A MERCADO:**\nDisparado clique físico no botão **V Mercado** com ${acaoRecomendada.probabilidadeAcerto}% de probabilidade de acerto.\nFundamento: ${acaoRecomendada.justificativa}`;
        }
      } else if (acaoRecomendada.tipo === "ZERAR") {
        const binPath = path.resolve("bin", "hug-win32.exe");
        await execFileAsync(binPath, ["toro_zerar"], { windowsHide: true, timeout: 6000 });
        msgExecucao = `⚡ **POSIÇÃO ENCERRADA A MERCADO (ZERAR):**\nPosição e ordens pendentes canceladas imediatamente para preservação de capital.`;
      } else {
        msgExecucao = `📊 **POSIÇÃO MANTIDA EM ANDAMENTO:**\n${acaoRecomendada.justificativa}`;
      }

      const relatorio = `📈 **I.A TRADER — RELATÓRIO DE EXECUÇÃO EM TEMPO REAL**
- **Status da Posição**: ${posicao.tipoPosicao.toUpperCase()} (${posicao.contratos || 1} Contrato)
- **Preço de Entrada**: ${posicao.precoEntrada || "Detectado na tela"} | **Resultado Atual**: ${posicao.pontosAtuais || "Em andamento"}
- **Stop Gain Atual**: ${posicao.stopGainAtual?.preco || "No gráfico"} (${posicao.stopGainAtual?.pontos || ""})
- **Stop Loss Atual**: ${posicao.stopLossAtual?.preco || "No gráfico"} (${posicao.stopLossAtual?.pontos || ""})
- **Confluência de Indicadores**: IFR ${indicadores.ifr} | VWAP ${indicadores.vwapBand} | Médias ${indicadores.medias}

${msgExecucao}

🎯 **Próximo Alvo Estatístico**: ${acaoRecomendada.novoPrecoAlvo || "Alvo dinâmico calculado com base no fluxo e bandas."}`;

      // Captura a tela atualizada com a ordem executada para comprovação visual
      let posScreenshot: string | undefined;
      try {
        await new Promise((r) => setTimeout(r, 400));
        const capFinal = await IATrader.capturarTelaToro();
        if (capFinal.success && capFinal.base64) {
          posScreenshot = capFinal.base64;
        }
      } catch {}

      return {
        sucesso: true,
        mensagem: relatorio,
        posicao,
        acaoExecutada: acaoRecomendada,
        screenshotBase64: posScreenshot,
      };
    } catch (err: any) {
      return {
        sucesso: false,
        mensagem: `Erro na execução da I.A Trader: ${err?.message}`,
        posicao: { posicionado: false, tipoPosicao: "zerado", contratos: 0 },
      };
    } finally {
      TravaAntiLooping.finalizar();
    }
  }

  /**
   * 5. Métodos Diretos de Conveniência para Ações Manuais Solicitadas pelo Usuário
   */
  public static async moverStopGain(x1?: number, y1?: number, x2?: number, y2?: number): Promise<boolean> {
    const binPath = path.resolve("bin", "hug-win32.exe");
    if (fs.existsSync(binPath)) {
      try {
        const args = ["toro_mover_stop_gain"];
        if (x1 !== undefined && y1 !== undefined && x2 !== undefined && y2 !== undefined) {
          args.push(String(Math.round(x1)), String(Math.round(y1)), String(Math.round(x2)), String(Math.round(y2)));
        }
        await execFileAsync(binPath, args, { windowsHide: true, timeout: 6000 });
        return true;
      } catch {}
    }
    return IATrader.arrastarOrdem(x1 || 810, y1 || 485, x2 || 810, y2 || 650);
  }

  public static async moverStopLoss(x1?: number, y1?: number, x2?: number, y2?: number): Promise<boolean> {
    const binPath = path.resolve("bin", "hug-win32.exe");
    if (fs.existsSync(binPath)) {
      try {
        const args = ["toro_mover_stop_loss"];
        if (x1 !== undefined && y1 !== undefined && x2 !== undefined && y2 !== undefined) {
          args.push(String(Math.round(x1)), String(Math.round(y1)), String(Math.round(x2)), String(Math.round(y2)));
        }
        await execFileAsync(binPath, args, { windowsHide: true, timeout: 6000 });
        return true;
      } catch {}
    }
    return IATrader.arrastarOrdem(x1 || 810, y1 || 335, x2 || 810, y2 || 410);
  }

  public static async protegerBreakeven(): Promise<boolean> {
    await DesktopVisionAutomation.focarJanela("Toro Trader");
    // Arrasta a linha de Stop Loss (-200 pts em Y=315) para a linha de Entrada (174.610 em Y=270)
    return IATrader.arrastarOrdem(880, 315, 880, 270);
  }
}
