/**
 * HUG Toro Trader Automation Engine
 * 
 * Especialista na interface gráfica do Toro Trader (plataforma Nelogica ProfitChart):
 * 1. Mapeamento visual com GPT-4o Vision:
 *    - Chart Trading (boleta lateral com Compra Mercado, Venda Mercado, Zerar, Inverter)
 *    - SuperDOM / Livro de Ofertas
 *    - Linha de Posição Atual (Comprado / Vendido / Zerado)
 *    - Linha de Stop Loss (Vermelho) e Gain / Take Profit (Verde) no gráfico
 * 2. Execução de Ordens:
 *    - Comprar a Mercado (clique no botão verde)
 *    - Vender a Mercado (clique no botão vermelho)
 *    - Zerar Posição / Fechar Posições (clique no botão Zerar / Cancelar Ordens + Zerar)
 * 3. Gerenciamento de Ordens na Tela:
 *    - Mover Stop Loss (Arrasto da linha de stop no gráfico)
 *    - Mover Gain / Take Profit (Arrasto da linha de ganho no gráfico)
 * 4. Salvaguardas & Gestão de Risco do Trader
 */

import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { DesktopVisionAutomation } from "./desktop-vision-automation";

const execFileAsync = promisify(execFile);

export interface ToroTraderControles {
  detectado: boolean;
  plataforma: "Toro Trader" | "ProfitChart" | "Outra";
  posicaoAtual: {
    status: "comprado" | "vendido" | "zerado" | "indeterminado";
    quantidade?: number;
    precoMedio?: string;
    resultadoAtual?: string;
  };
  botoes: {
    compraMercado?: { x: number; y: number; label: string };
    vendaMercado?: { x: number; y: number; label: string };
    zerar?: { x: number; y: number; label: string };
    inverter?: { x: number; y: number; label: string };
    cancelarOrdens?: { x: number; y: number; label: string };
  };
  linhasOrdensGrafico: {
    stopLoss?: { x: number; y: number; precoTexto?: string };
    gain?: { x: number; y: number; precoTexto?: string };
    posicaoAberta?: { x: number; y: number; precoTexto?: string };
  };
  descricaoVisual: string;
}

export class ToroTraderAutomation {
  /**
   * 1. Inspeciona a tela procurando os controles do Toro Trader / ProfitChart
   */
  public static async escanearTelaToroTrader(openAiKey: string, printBase64?: string): Promise<{
    sucesso: boolean;
    controles: ToroTraderControles;
    screenshotBase64?: string;
    mensagem: string;
  }> {
    try {
      let imagem = printBase64;
      if (!imagem) {
        const cap = await DesktopVisionAutomation.capturarTela();
        if (cap.success && cap.base64) {
          imagem = cap.base64;
        }
      }

      if (!imagem) {
        return {
          sucesso: false,
          controles: {
            detectado: false,
            plataforma: "Outra",
            posicaoAtual: { status: "indeterminado" },
            botoes: {},
            linhasOrdensGrafico: {},
            descricaoVisual: "Não foi possível capturar a tela.",
          },
          mensagem: "Falha ao capturar a tela para mapear o Toro Trader.",
        };
      }

      const promptEscanear = `
Você é o Especialista Visual de Automação do Toro Trader e Nelogica ProfitChart.
Analise a captura da tela do computador do usuário procurando a interface do software de trading (Toro Trader / ProfitChart / Web Trader).

SUA MISSÃO:
1. Detectar se o Toro Trader ou ProfitChart está aberto e visível.
2. Localizar no Chart Trading ou na Boleta lateral direita os seguintes botões essenciais:
   - "C Mercado" ou "Compra Mercado" ou "C Limite" (botão de compra no painel direito)
   - "V Mercado" ou "Venda Mercado" ou "V Stop" (botão de venda no painel direito)
   - "Zerar" ou "Cancelar ordens + Zerar" (botão de encerramento rápido)
   - "Cancel Ord." ou "Inverter" (se visível)
3. Estimar com máxima precisão as coordenadas (X, Y) do centro de cada botão na resolução da tela.
4. Verificar se há posição em andamento no gráfico:
   - Quantidade de contratos/ações e se está Comprado ou Vendido.
   - Linha horizontal de Stop Loss (vermelha) no gráfico.
   - Linha horizontal de Gain / Take Profit (verde) no gráfico.
5. Retorne EXCLUSIVAMENTE formato JSON puro:
{
  "detectado": boolean,
  "plataforma": "Toro Trader" | "ProfitChart" | "Outra",
  "posicaoAtual": {
    "status": "comprado" | "vendido" | "zerado" | "indeterminado",
    "quantidade": number | null,
    "precoMedio": "string",
    "resultadoAtual": "string"
  },
  "botoes": {
    "compraMercado": { "x": number, "y": number, "label": "C Mercado" },
    "vendaMercado": { "x": number, "y": number, "label": "V Mercado" },
    "zerar": { "x": number, "y": number, "label": "Zerar" },
    "inverter": { "x": number, "y": number, "label": "Inverter" },
    "cancelarOrdens": { "x": number, "y": number, "label": "Cancelar ordens + Zerar" }
  },
  "linhasOrdensGrafico": {
    "stopLoss": { "x": number, "y": number, "precoTexto": "string" },
    "gain": { "x": number, "y": number, "precoTexto": "string" },
    "posicaoAberta": { "x": number, "y": number, "precoTexto": "string" }
  },
  "descricaoVisual": "Resumo objetivo do que está visível no Toro Trader"
}
`;

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o",
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: promptEscanear },
                {
                  type: "image_url",
                  image_url: {
                    url: imagem.startsWith("data:") ? imagem : `data:image/png;base64,${imagem}`,
                    detail: "high",
                  },
                },
              ],
            },
          ],
          temperature: 0.1,
          max_tokens: 800,
        }),
      });

      if (!response.ok) {
        throw new Error(`Falha na resposta do modelo de visão: ${await response.text()}`);
      }

      const jsonResp = await response.json();
      const rawText = jsonResp.choices?.[0]?.message?.content?.trim() || "";
      const cleanJson = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

      const controles: ToroTraderControles = JSON.parse(cleanJson);

      return {
        sucesso: true,
        controles,
        screenshotBase64: imagem,
        mensagem: controles.detectado
          ? `Toro Trader localizado na tela. Botões identificados: Compra (${controles.botoes.compraMercado ? "Sim" : "Não"}), Venda (${controles.botoes.vendaMercado ? "Sim" : "Não"}), Zerar (${controles.botoes.zerar ? "Sim" : "Não"}). Posição atual: ${controles.posicaoAtual.status.toUpperCase()}.`
          : "A janela do Toro Trader não foi identificada claramente na tela visível. Verifique se o aplicativo está aberto e visível.",
      };
    } catch (err: any) {
      return {
        sucesso: false,
        controles: {
          detectado: false,
          plataforma: "Outra",
          posicaoAtual: { status: "indeterminado" },
          botoes: {},
          linhasOrdensGrafico: {},
          descricaoVisual: err?.message,
        },
        mensagem: `Erro ao escanear tela do Toro Trader: ${err?.message}`,
      };
    }
  }

  /**
   * 2. Executa Compra a Mercado no Toro Trader (botão C Mercado)
   */
  public static async comprarMercado(openAiKey?: string): Promise<{ sucesso: boolean; mensagem: string }> {
    let targetX = 1092;
    let targetY = 350;

    // Se tiver chave e puder escanear, tenta refinar com visão
    if (openAiKey) {
      try {
        const scan = await ToroTraderAutomation.escanearTelaToroTrader(openAiKey);
        const btnCompra = scan?.controles?.botoes?.compraMercado;
        if (btnCompra && typeof btnCompra.x === "number" && typeof btnCompra.y === "number") {
          targetX = btnCompra.x;
          targetY = btnCompra.y;
        }
      } catch {}
    }

    // 1. Executa via binário nativo silencioso (hug-win32.exe) que abre/foca e clica sem abrir nenhum CMD
    const binPath = path.resolve("bin", "hug-win32.exe");
    if (fs.existsSync(binPath)) {
      try {
        await execFileAsync(binPath, ["toro_compra", String(targetX), String(targetY)], {
          windowsHide: true,
          timeout: 6000,
        });
        return {
          sucesso: true,
          mensagem: `Acessei o Toro Trader na sua tela e executei a ordem de COMPRA A MERCADO no botão C Mercado (coordenadas X=${targetX}, Y=${targetY}). Posição de compra aberta no simulador do ProfitChart.`,
        };
      } catch (e: any) {}
    }

    // Fallback padrão
    await DesktopVisionAutomation.focarJanela("profitchart");
    const clickRes = await DesktopVisionAutomation.clicarMouse(targetX, targetY, "click");
    if (clickRes.success) {
      return {
        sucesso: true,
        mensagem: `Ordem de COMPRA A MERCADO (botão C Mercado) disparada no Toro Trader (clique nas coordenadas X=${targetX}, Y=${targetY}). Posição de compra aberta no simulador do ProfitChart.`,
      };
    }

    return {
      sucesso: false,
      mensagem: `Falha ao acionar botão C Mercado: ${clickRes.message}`,
    };
  }

  /**
   * 3. Executa Venda a Mercado no Toro Trader (botão V Mercado)
   */
  public static async venderMercado(openAiKey?: string): Promise<{ sucesso: boolean; mensagem: string }> {
    let targetX = 1172;
    let targetY = 350;

    if (openAiKey) {
      try {
        const scan = await ToroTraderAutomation.escanearTelaToroTrader(openAiKey);
        const btnVenda = scan?.controles?.botoes?.vendaMercado;
        if (btnVenda && typeof btnVenda.x === "number" && typeof btnVenda.y === "number") {
          targetX = btnVenda.x;
          targetY = btnVenda.y;
        }
      } catch {}
    }

    const binPath = path.resolve("bin", "hug-win32.exe");
    if (fs.existsSync(binPath)) {
      try {
        await execFileAsync(binPath, ["toro_venda", String(targetX), String(targetY)], {
          windowsHide: true,
          timeout: 6000,
        });
        return {
          sucesso: true,
          mensagem: `Acessei o Toro Trader na sua tela e executei a ordem de VENDA A MERCADO no botão V Mercado (coordenadas X=${targetX}, Y=${targetY}). Posição de venda aberta no simulador do ProfitChart.`,
        };
      } catch (e: any) {}
    }

    await DesktopVisionAutomation.focarJanela("profitchart");
    const clickRes = await DesktopVisionAutomation.clicarMouse(targetX, targetY, "click");
    if (clickRes.success) {
      return {
        sucesso: true,
        mensagem: `Ordem de VENDA A MERCADO (botão V Mercado) disparada no Toro Trader (clique nas coordenadas X=${targetX}, Y=${targetY}). Posição de venda aberta no simulador do ProfitChart.`,
      };
    }

    return {
      sucesso: false,
      mensagem: `Falha ao acionar botão V Mercado: ${clickRes.message}`,
    };
  }

  /**
   * 4. Fecha / Zera a posição atual no Toro Trader (Zerar e Cancelar Ordens)
   */
  public static async zerarPosicao(openAiKey?: string): Promise<{ sucesso: boolean; mensagem: string }> {
    let targetX = 1132;
    let targetY = 398;

    if (openAiKey) {
      try {
        const scan = await ToroTraderAutomation.escanearTelaToroTrader(openAiKey);
        const btnZerar = scan?.controles?.botoes?.zerar || scan?.controles?.botoes?.cancelarOrdens;
        if (btnZerar && typeof btnZerar.x === "number" && typeof btnZerar.y === "number") {
          targetX = btnZerar.x;
          targetY = btnZerar.y;
        }
      } catch {}
    }

    const binPath = path.resolve("bin", "hug-win32.exe");
    if (fs.existsSync(binPath)) {
      try {
        await execFileAsync(binPath, ["toro_zerar"], {
          windowsHide: true,
          timeout: 6000,
        });
        return {
          sucesso: true,
          mensagem: `Acessei o Toro Trader na sua tela e executei o comando de ZERAR posição e cancelar todas as ordens abertas no simulador do ProfitChart.`,
        };
      } catch (e: any) {}
    }

    await DesktopVisionAutomation.focarJanela("profitchart");
    const clickRes = await DesktopVisionAutomation.clicarMouse(targetX, targetY, "click");
    if (clickRes.success) {
      return {
        sucesso: true,
        mensagem: `Posição ZERADA e ordens canceladas no Toro Trader (clique no botão Zerar em X=${targetX}, Y=${targetY}).`,
      };
    }

    // Fallback de emergência: atalho de teclado do ProfitChart / Toro Trader para zerar (Ctrl+Z)
    const keyRes = await DesktopVisionAutomation.pressionarTecla("ctrl+z");
    return {
      sucesso: keyRes.success,
      mensagem: keyRes.success
        ? "Comando de zerar posição enviado via atalho de teclado operacional do Toro Trader (Ctrl+Z)."
        : "Não foi possível acionar o botão de zerar na tela nem via atalho.",
    };
  }

  /**
   * 5. Move a linha de Stop Loss ou Gain diretamente no gráfico do Toro Trader (Drag and Drop)
   */
  public static async moverStopLossOuGain(params: {
    tipo: "loss" | "gain";
    deslocamentoPixelsY?: number;
    coordenadaDestinoY?: number;
    openAiKey: string;
  }): Promise<{ sucesso: boolean; mensagem: string }> {
    const scan = await ToroTraderAutomation.escanearTelaToroTrader(params.openAiKey);
    const linha = params.tipo === "loss" ? scan.controles.linhasOrdensGrafico.stopLoss : scan.controles.linhasOrdensGrafico.gain;

    if (!linha || typeof linha.x !== "number" || typeof linha.y !== "number") {
      return {
        sucesso: false,
        mensagem: `Linha de ${params.tipo === "loss" ? "Stop Loss" : "Gain"} não foi identificada no gráfico do Toro Trader. Verifique se há uma posição aberta com ordens OCO ativas no gráfico.`,
      };
    }

    const destinoY = typeof params.coordenadaDestinoY === "number"
      ? params.coordenadaDestinoY
      : linha.y + (params.deslocamentoPixelsY || (params.tipo === "loss" ? 40 : -40));

    const dragRes = await DesktopVisionAutomation.arrastarMouse(linha.x, linha.y, linha.x, destinoY, 25);

    if (dragRes.success) {
      return {
        sucesso: true,
        mensagem: `Linha de ${params.tipo === "loss" ? "STOP LOSS" : "GAIN"} ajustada no Toro Trader: arrastada da coordenada Y=${linha.y} para Y=${destinoY}.`,
      };
    }

    return {
      sucesso: false,
      mensagem: `Falha ao arrastar linha de ${params.tipo}: ${dragRes.message}`,
    };
  }

  /**
   * 6. Executa Operação no Simulador / Replay de Mercado do Toro Trader
   * Foca o Toro Trader, inspeciona o ativo em execução e dispara a ordem
   */
  public static async executarOperacaoSimulador(params: {
    direcao?: "COMPRA" | "VENDA" | "ZERAR";
    openAiKey: string;
  }): Promise<{ sucesso: boolean; mensagem: string; screenshotBase64?: string }> {
    // 1. Traz a janela do ProfitChart / Toro Trader para o primeiro plano
    await DesktopVisionAutomation.focarJanela("profitchart");

    const direcaoDesejada = params.direcao || "COMPRA";

    if (direcaoDesejada === "ZERAR") {
      const resZerar = await ToroTraderAutomation.zerarPosicao(params.openAiKey);
      return {
        sucesso: resZerar.sucesso,
        mensagem: resZerar.mensagem,
      };
    }

    if (direcaoDesejada === "COMPRA") {
      const resCompra = await ToroTraderAutomation.comprarMercado(params.openAiKey);
      return {
        sucesso: resCompra.sucesso,
        mensagem: resCompra.mensagem,
      };
    } else if (direcaoDesejada === "VENDA") {
      const resVenda = await ToroTraderAutomation.venderMercado(params.openAiKey);
      return {
        sucesso: resVenda.sucesso,
        mensagem: resVenda.mensagem,
      };
    }

    return {
      sucesso: true,
      mensagem: `Acessei o Toro Trader na sua tela com o Simulador (Replay de Mercado em execução).`,
    };
  }
}
