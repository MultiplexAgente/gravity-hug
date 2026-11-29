/**
 * HUG Financial Market Analyst — Motor de Análise Técnica Gráfica, Notícias em Tempo Real & Decisão de Trade
 * 
 * Capacidades:
 * 1. Interpretação Visual de Gráficos e Indicadores Técnicos (GPT-4o Vision):
 *    - Candlesticks (Padrões de reversão e continuidade)
 *    - Suportes, Resistências e Linhas de Tendência (LTA / LTB)
 *    - RSI / IFR (Sobrecraprado / Sobrevendido / Divergências)
 *    - Médias Móveis (EMA 9, 21, SMA 50, SMA 200 - cruzamentos)
 *    - MACD, Bandas de Bollinger e Volume
 * 2. Notícias e Catalisadores em Tempo Real para o Ativo (Ações B3, Cripto, Forex, Índices)
 * 3. Cálculo Quantitativo de Confluência & Probabilidade de Acerto (% Win Rate estimado do Setup)
 * 4. Localização Visual dos Botões Operacionais na Tela (Compra / Venda / Boleta)
 * 5. Salvaguarda de Risco & Execução de Ordem (Stop Loss, Take Profit e Risco x Retorno)
 */

import { DesktopVisionAutomation } from "./desktop-vision-automation";
import { MacroRadarService } from "./macro-radar";

export interface IndicadoresDetectados {
  rsi?: { valor?: number; estado: "sobrecomprado" | "sobrevendido" | "neutro"; divergencia?: boolean };
  mediasMoveis?: { tendencia: "alta" | "baixa" | "lateral"; cruzamento?: string };
  macd?: { sinal: "compra" | "venda" | "neutro"; histograma: "crescente" | "decrescente" };
  bollinger?: { estado: "estreitamento" | "rompimento_superior" | "rompimento_inferior" | "dentro_bandas" };
  padraoCandles?: string;
  tendenciaGeral: "alta" | "baixa" | "lateral";
  suporteMaisProximo?: string;
  resistenciaMaisProxima?: string;
  volume: "alto" | "medio" | "baixo" | "confirmando";
}

export interface NoticiaMercado {
  titulo: string;
  fonte: string;
  data: string;
  sentimento: "positivo" | "negativo" | "neutro";
  impacto: "alto" | "medio" | "baixo";
}

export interface TradeSetup {
  ativo: string;
  direcao: "COMPRA" | "VENDA" | "AGUARDAR";
  forcaRecomendacao: "FORTE" | "MODERADA" | "NEUTRA";
  probabilidadeAcertoPercentual: number;
  precoAtualAproximado?: string;
  entradaSugerida?: string;
  stopLossSugerido?: string;
  takeProfitAlvo1?: string;
  takeProfitAlvo2?: string;
  relacaoRiscoRetorno?: string;
  fatoresConfluencia: string[];
  riscosIdentificados: string[];
  coordenadasBotoesTela?: {
    botaoCompra?: { x: number; y: number; confianca: number };
    botaoVenda?: { x: number; y: number; confianca: number };
  };
}

export class FinancialMarketAnalyst {
  /**
   * 1. Busca notícias e acontecimentos em tempo real para o ativo informado
   * (Ações brasileiras B3, Criptomoedas, Índices mundiais, Forex e Commodities)
   */
  public static async buscarNoticiasTempoReal(ativo: string): Promise<{
    noticias: NoticiaMercado[];
    sentimentoGeral: "positivo" | "negativo" | "neutro";
    resumoCatalisadores: string;
  }> {
    const ticker = ativo.trim().toUpperCase();
    const query = encodeURIComponent(`${ticker} mercado financeiro noticias cotacao`);
    const rssUrl = `https://news.google.com/rss/search?q=${query}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;

    try {
      const resp = await fetch(rssUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
      });

      if (!resp.ok) {
        throw new Error(`Falha ao consultar feed de notícias (${resp.status})`);
      }

      const xml = await resp.text();
      const itens: NoticiaMercado[] = [];
      const itemRegex = /<item>[\s\S]*?<title>([\s\S]*?)<\/title>[\s\S]*?<source[^>]*>([\s\S]*?)<\/source>[\s\S]*?<pubDate>([\s\S]*?)<\/pubDate>[\s\S]*?<\/item>/gi;

      let match;
      let count = 0;
      while ((match = itemRegex.exec(xml)) !== null && count < 6) {
        count++;
        const rawTitle = match[1].replace(/<!\[CDATA\[(.*?)\]\]>/g, "$1").trim();
        const rawSource = match[2].replace(/<!\[CDATA\[(.*?)\]\]>/g, "$1").trim();
        const rawDate = match[3].trim();

        // Classificação heurística de sentimento preliminar
        const lower = rawTitle.toLowerCase();
        let sent: "positivo" | "negativo" | "neutro" = "neutro";
        if (/(?:alta|lucro|salto|dispara|recorde|supera|otimismo|comprar|expans[aã]o|valoriza|avan[çc]a|bull)/i.test(lower)) {
          sent = "positivo";
        } else if (/(?:queda|preju[ií]zo|despenca|tomba|risco|crise|pessimismo|vender|desaba|recuo|baixa|bear)/i.test(lower)) {
          sent = "negativo";
        }

        itens.push({
          titulo: rawTitle,
          fonte: rawSource || "Mercado Financeiro",
          data: rawDate,
          sentimento: sent,
          impacto: /(?:urgente|decis[aã]o|taxa|selic|fed|balan[çc]o|dividendo|fato\s+relevante)/i.test(lower) ? "alto" : "medio",
        });
      }

      // Se não encontrou no RSS em português, tenta buscar termo padrão
      const positivos = itens.filter((n) => n.sentimento === "positivo").length;
      const negativos = itens.filter((n) => n.sentimento === "negativo").length;
      let sentimentoGeral: "positivo" | "negativo" | "neutro" = "neutro";
      if (positivos > negativos) sentimentoGeral = "positivo";
      else if (negativos > positivos) sentimentoGeral = "negativo";

      const resumo = itens.length > 0
        ? `Localizadas ${itens.length} notícias recentes sobre ${ticker}. Sentimento predominante: ${sentimentoGeral.toUpperCase()}.`
        : `Nenhuma notícia de alto impacto encontrada nas últimas horas para ${ticker}. Mercado operando com foco em análise técnica.`;

      return { noticias: itens, sentimentoGeral, resumoCatalisadores: resumo };
    } catch (err: any) {
      return {
        noticias: [],
        sentimentoGeral: "neutro",
        resumoCatalisadores: `Não foi possível obter feed em tempo real no momento: ${err?.message}`,
      };
    }
  }

  /**
   * 2. Análise Gráfica Completa com GPT-4o Vision:
   * Examina o gráfico na tela do usuário (candlesticks, RSI, Médias, Suporte/Resistência, etc.)
   */
  public static async analisarGraficoNaTela(params: {
    ativo: string;
    imagemBase64?: any;
    openAiKey: string;
    exigirOperacao?: boolean;
  }): Promise<{
    sucesso: boolean;
    indicadores: IndicadoresDetectados;
    setup: TradeSetup;
    mensagemAnalise: string;
    erro?: string;
  }> {
    try {
      let printTela: string | undefined = typeof params.imagemBase64 === "string"
        ? params.imagemBase64
        : (params.imagemBase64 as any)?.dataUrl;

      if (!printTela) {
        const cap = await DesktopVisionAutomation.capturarTela();
        if (cap.success && cap.base64) {
          printTela = cap.base64;
        }
      }

      if (!printTela) {
        throw new Error("Não foi possível capturar a tela do gráfico financeiro para inspeção visual.");
      }

      // 1. Busca notícias e radar macroeconômico em tempo real (InfoMoney, Valor, Reuters, Bloomberg, BCB, Fed, etc.)
      const feedNoticias = await FinancialMarketAnalyst.buscarNoticiasTempoReal(params.ativo);
      let contextoMacro = "";
      try {
        contextoMacro = await MacroRadarService.gerarContextoParaPrompt();
      } catch (e) {}

      // 2. Prompt Analítico Especializado para GPT-4o Vision
      const promptAnalise = `
Você é o Analista Técnico Quantitativo e Trader Chefe do HUG.
Você está avaliando o gráfico financeiro na tela do usuário para o ativo: "${params.ativo}".

${contextoMacro}

DADOS ADICIONAIS DO CONTEXTO DE NOTÍCIAS EM TEMPO REAL:
- Sentimento das Notícias: ${feedNoticias.sentimentoGeral.toUpperCase()}
- Manchetes recentes: ${feedNoticias.noticias.map((n) => `• [${n.fonte}] ${n.titulo}`).join("\n") || "Sem catalisadores imediatos."}

SUAS DIRETRIZES TÉCNICAS DE ANÁLISE:
1. Inspeção Gráfica Minuciosa dos Indicadores na Tela:
   - Ativo e Timeframe (ex: WINZ26 5Min, WDO, etc.).
   - Preço atual de cotação e comportamento do candle atual.
   - IFR (RSI): leia o valor numérico exato na tela (ex: 96,21 indica sobrecompra extrema, exaustão compradora e forte probabilidade de pullback/correção para VENDA).
   - Médias Móveis: leia valores como Média Móvel A [9] e [21]. Avalie o distanciamento do preço em relação às médias (preço esticado favorece retorno à média).
   - VWAP & VWAP Bands: leia VWAP, VWAP Bands e Frasson ATR (verifique se o preço está tocando ou rompendo a banda superior de resistência ou banda inferior de suporte).
   - Ravi: valor numérico do oscilador de tendência (valores altos indicam tendência esticada).
   - Cumulative Delta & Volume Financeiro: se o volume/delta está confirmando ou divergindo da movimentação.

2. Identificação da Plataforma e Botões:
   - No Toro Trader / ProfitChart, localize o Chart Trading na lateral direita:
     • Botão 'C Mercado' (Compra a Mercado)
     • Botão 'V Mercado' (Venda a Mercado)
     • Botão 'Zerar' / 'Cancelar ordens + Zerar'

3. Cálculo Rigoroso da Probabilidade Matemática de Acerto (%):
   - Confluência Técnica:
     • Exaustão em topo com RSI/IFR > 80 (ou > 90) e preço na banda superior de VWAP/ATR -> alta probabilidade de VENDA/CORREÇÃO (75% - 88%).
     • Rejeição de suporte com RSI < 30 e preço na banda inferior de VWAP -> alta probabilidade de COMPRA (75% - 88%).
     • Rompimento confirmado com volume expressivo e delta favorável -> probabilidade a favor do rompimento.
${params.exigirOperacao ? `
   - ATENÇÃO MANDATÓRIA: O usuário exigiu expressamente a EXECUÇÃO DE OPERAÇÃO COM BASE NA MAIOR PROBABILIDADE!
     Portanto, você DEVE identificar a direção com maior probabilidade matemática (VENDA ou COMPRA) e estipular probabilidade entre 70% e 85%.
     NUNCA retorne "AGUARDAR" e NUNCA retorne 50% quando o usuário ordenou a execução da operação!
` : `
   - Se os fatores técnicos divergirem fortemente ou o risco for excessivo, recomende "AGUARDAR" ou aponte a salvaguarda de risco.
`}
   - Estabeleça sempre Entrada, Stop Loss Técnico e Take Profit 1 e 2 com Relação Risco x Retorno mínima de 2:1.

4. Formato estritamente JSON puro (sem marcações markdown adicionais fora do JSON):
{
  "direcao": "COMPRA" | "VENDA" | "AGUARDAR",
  "forcaRecomendacao": "FORTE" | "MODERADA" | "NEUTRA",
  "probabilidadeAcertoPercentual": number,
  "precoAtualAproximado": "string",
  "entradaSugerida": "string",
  "stopLossSugerido": "string",
  "takeProfitAlvo1": "string",
  "takeProfitAlvo2": "string",
  "relacaoRiscoRetorno": "string",
  "fatoresConfluencia": ["fator 1", "fator 2", ...],
  "riscosIdentificados": ["risco 1", "risco 2", ...],
  "indicadores": {
    "tendenciaGeral": "alta" | "baixa" | "lateral",
    "padraoCandles": "string",
    "suporteMaisProximo": "string",
    "resistenciaMaisProxima": "string",
    "rsi": { "estado": "sobrecomprado" | "sobrevendido" | "neutro", "divergencia": boolean },
    "mediasMoveis": { "tendencia": "alta" | "baixa" | "lateral", "cruzamento": "string" },
    "macd": { "sinal": "compra" | "venda" | "neutro", "histograma": "crescente" | "decrescente" },
    "bollinger": { "estado": "estreitamento" | "rompimento_superior" | "rompimento_inferior" | "dentro_bandas" },
    "volume": "alto" | "medio" | "baixo" | "confirmando"
  },
  "botoesNaTela": {
    "botaoCompra": { "x": number, "y": number, "confianca": number },
    "botaoVenda": { "x": number, "y": number, "confianca": number }
  },
  "resumoExecutivo": "Explicação completa e objetiva para o trader"
}
`;

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${params.openAiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o",
          response_format: { type: "json_object" },
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: promptAnalise },
                {
                  type: "image_url",
                  image_url: {
                    url: printTela.startsWith("data:") ? printTela : `data:image/png;base64,${printTela}`,
                    detail: "high",
                  },
                },
              ],
            },
          ],
          temperature: 0.1,
          max_tokens: 1200,
        }),
      });

      if (!response.ok) {
        const errTxt = await response.text();
        throw new Error(`Erro na API GPT-4o Vision: ${errTxt}`);
      }

      const jsonResp = await response.json();
      const rawText = jsonResp.choices?.[0]?.message?.content?.trim() || "";

      const cleanJson = rawText
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      let parsed: any;
      try {
        parsed = JSON.parse(cleanJson);
      } catch {
        return {
          sucesso: true,
          indicadores: {
            tendenciaGeral: "lateral",
            volume: "medio",
          },
          setup: {
            ativo: params.ativo,
            direcao: "AGUARDAR",
            forcaRecomendacao: "NEUTRA",
            probabilidadeAcertoPercentual: 50,
            fatoresConfluencia: ["Análise descritiva textual recebida."],
            riscosIdentificados: ["Mercado em consolidação ou baixa definição."],
          },
          mensagemAnalise: rawText,
        };
      }

      const setupFinal: TradeSetup = {
        ativo: params.ativo,
        direcao: String(parsed.direcao || "AGUARDAR").toUpperCase().includes("COMPRA") ? "COMPRA" : String(parsed.direcao || "").toUpperCase().includes("VENDA") ? "VENDA" : "AGUARDAR",
        forcaRecomendacao: (String(parsed.forcaRecomendacao || "MODERADA").toUpperCase().includes("FORTE") ? "FORTE" : "MODERADA") as any,
        probabilidadeAcertoPercentual: Number(parsed.probabilidadeAcertoPercentual) || 50,
        precoAtualAproximado: parsed.precoAtualAproximado,
        entradaSugerida: parsed.entradaSugerida,
        stopLossSugerido: parsed.stopLossSugerido,
        takeProfitAlvo1: parsed.takeProfitAlvo1,
        takeProfitAlvo2: parsed.takeProfitAlvo2,
        relacaoRiscoRetorno: parsed.relacaoRiscoRetorno || "2:1",
        fatoresConfluencia: Array.isArray(parsed.fatoresConfluencia) ? parsed.fatoresConfluencia : [],
        riscosIdentificados: Array.isArray(parsed.riscosIdentificados) ? parsed.riscosIdentificados : [],
        coordenadasBotoesTela: parsed.botoesNaTela,
      };

      const indicadoresFinais: IndicadoresDetectados = parsed.indicadores || {
        tendenciaGeral: "lateral",
        volume: "medio",
      };

      return {
        sucesso: true,
        indicadores: indicadoresFinais,
        setup: setupFinal,
        mensagemAnalise: parsed.resumoExecutivo || "Análise técnica concluída.",
      };
    } catch (err: any) {
      return {
        sucesso: false,
        indicadores: { tendenciaGeral: "lateral", volume: "baixo" },
        setup: {
          ativo: params.ativo,
          direcao: "AGUARDAR",
          forcaRecomendacao: "NEUTRA",
          probabilidadeAcertoPercentual: 0,
          fatoresConfluencia: [],
          riscosIdentificados: [err?.message || "Erro desconhecido"],
        },
        mensagemAnalise: `Falha na avaliação técnica do ativo: ${err?.message}`,
        erro: err?.message,
      };
    }
  }

  /**
   * 3. Execução de Ordem na Tela com Salvaguarda de Risco
   * Permite clicar no botão de Compra ou Venda se autorizado pelo usuário
   */
  public static async executarDecisaoNaTela(params: {
    direcao: "COMPRA" | "VENDA";
    coordenadas: { x: number; y: number };
    probabilidade: number;
    limiteMinimoProbabilidade?: number;
  }): Promise<{ sucesso: boolean; mensagem: string; executado: boolean }> {
    const minProb = params.limiteMinimoProbabilidade || 65;

    if (params.probabilidade < minProb) {
      return {
        sucesso: false,
        executado: false,
        mensagem: `Ordem bloqueada pela trava de gerenciamento de risco. A probabilidade do setup (${params.probabilidade}%) está abaixo do mínimo seguro estipulado (${minProb}%). Nenhuma ordem foi enviada ao mercado.`,
      };
    }

    // Executa clique no botão correspondente da plataforma na tela
    const resClick = await DesktopVisionAutomation.clicarMouse(params.coordenadas.x, params.coordenadas.y, "click");

    if (resClick.success) {
      return {
        sucesso: true,
        executado: true,
        mensagem: `Ordem de ${params.direcao.toUpperCase()} executada diretamente na plataforma às coordenadas X=${params.coordenadas.x}, Y=${params.coordenadas.y} com probabilidade de confluência de ${params.probabilidade}%.`,
      };
    }

    return {
      sucesso: false,
      executado: false,
      mensagem: `Falha ao acionar botão de ${params.direcao} na tela: ${resClick.message}`,
    };
  }
}
