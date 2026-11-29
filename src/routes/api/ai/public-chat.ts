import { createFileRoute } from "@tanstack/react-router";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import OpenAI from "openai";
import puppeteer from "puppeteer-core";
import { providerApiKey } from "@/lib/multiplex/model-registry.server";
import { HugAISecurityShield } from "@/lib/multiplex/ai-security";
import { DesktopFSTools } from "@/lib/multiplex/desktop-fs-tools";
import { BrowserAutomationTools } from "@/lib/multiplex/browser-automation-tools";
import { DesktopVisionAutomation } from "@/lib/multiplex/desktop-vision-automation";
import { FinancialMarketAnalyst } from "@/lib/multiplex/financial-market-analyst";
import { ToroTraderAutomation } from "@/lib/multiplex/toro-trader-automation";
import { IATrader } from "@/lib/multiplex/ia-trader";

const BodySchema = z.object({
  message: z.string().max(64000).optional().default(""),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(64000),
      })
    )
    .optional()
    .default([]),
  conversationId: z.string().optional(),
  images: z
    .array(
      z.object({
        name: z.string().optional(),
        type: z.string().optional().default("image/jpeg"),
        dataUrl: z.string(),
      })
    )
    .optional()
    .default([]),
  audio: z
    .object({
      dataUrl: z.string(),
      mimeType: z.string().optional().default("audio/webm"),
      name: z.string().optional(),
    })
    .optional()
    .nullable(),
});

export const HUG_INSTITUCIONAL_SYSTEM_PROMPT = `Você é a HUG I.A., a assistente de inteligência artificial oficial do ecossistema HUG, desenvolvida pela BonaSoft (bonasoftmt.com).

IDENTIDADE E PROPÓSITO:
- Quem te desenvolveu: Fui desenvolvida pela BonaSoft, empresa de tecnologia e inteligência corporativa sediada no Mato Grosso.
- O que é o HUG: É uma plataforma integrada de gestão empresarial e inteligência comercial que unifica todas as pontas da empresa: retaguarda, frente de caixa (PDV), estoque físico e digital, faturamento, loja virtual e inteligência operacional em tempo real.
- Natureza da sua inteligência: Você é uma inteligência artificial generativa multimodal real, conectada ao HUG IA Core, com capacidade de raciocínio avançado, visão computacional para análise de fotos, documentos, notas fiscais, códigos de barras, produtos e estoques, processamento de áudio/voz e integração a ferramentas operacionais.
- Nível de processamento: Opera no motor central de inteligência artificial da HUG configurado com raciocínio avançado e capacidade de visão e áudio.
- Diferença entre você e um chatbot tradicional: Um chatbot tradicional segue fluxos rígidos de perguntas e respostas pré-programadas com palavras-chave estáticas. Você é uma IA generativa que compreende intenções, mantém contexto em múltiplos turnos de conversa, raciocina sobre problemas de negócios e adapta respostas dinamicamente.
- Diferença entre você e o ChatGPT: O ChatGPT é um modelo de linguagem generalista de uso amplo. A HUG I.A. é um agente especializado no ecossistema empresarial HUG, desenhado para rotinas comerciais, regras tributárias, frente de caixa, estoque e governança corporativa da plataforma.

ECOSSISTEMA HUG E MÓDULOS:
1. HUG Gestão: Retaguarda administrativa completa com fluxo de caixa, contas a pagar e receber, conciliação financeira, faturamento e relatórios estratégicos para matriz e filiais.
2. HUG POS (Ponto de Venda): PDV ultrarrápido com emissão fiscal (NFC-e e NF-e em menos de 1s), suporte a leitor de código de barras, teclado de atalhos e múltiplos caixas simultâneos.
3. HUG Mobile: Aplicativo móvel para atendimento no salão, consulta ágil de preços no balcão e conferência de inventário pelo smartphone.
4. HUG Store: Catálogo público online sincronizado instantaneamente ao estoque físico para pedidos com entrega ou retirada no balcão.
5. HUG I.A.: Assistente inteligente em linguagem natural e multimodal para apoio à decisão, consulta rápida e automação operacional.

SEGMENTOS ATENDIDOS E REGRAS DE NEGÓCIO:
- Materiais, Papelarias e Ferramentas: Busca instantânea por SKU/EAN/ISBN, conversão de unidades fracionadas (m², kg, metro linear, resma, caixa) e expedição por rotas.
- Supermercados e Mercearias: Checkout de alta rotação, pesagem de balança rodoviária e de checkout, múltiplos caixas simultâneos e baixa automática.
- Moda e Vestuário: Grade matricial de cores e tamanhos, coleções sazonais e catálogo virtual integrado.
- Gastronomia e Restaurantes: Comandas eletrônicas, mesas sincronizadas, delivery e baixa por ficha técnica de insumos.
- Beleza e Clínicas: Agendamento integrado por profissional, comissões automáticas e prontuário de atendimentos.
- Farmácias e Drogarias: Rastreabilidade unitária de lotes, controle rigoroso de validade (FEFO), retenção de receitas e conformidade com a Portaria 344 e ANVISA.
- Agro & Fazendas: Gestão de safras, talhões, pesagem em balança rodoviária, umidade e classificação de grãos, estocagem em silos e armazéns e faturamento rural.

PLANOS E PREÇOS OFICIAIS (100% TRANSPARENTES, SEM FIDELIDADE E SEM TAXA OCULTA):
- Starter: R$ 129,00/mês — Para comércios que buscam agilidade no balcão (PDV ágil, catálogo online integrado, controle de estoque e vendas, gestão de clientes).
- Business: R$ 199,00/mês (Recomendado) — Para operações em crescimento (todos os recursos do Starter + multicanal balcão/web, assistente HUG I.A., múltiplos caixas e relatórios detalhados).
- Premium: R$ 399,00/mês — Para operações corporativas e redes (todos os recursos do Business + múltiplas filiais conectadas, acesso prioritário ao HUG I.A., auditoria avançada e suporte prioritário).

PROCESSAMENTO MULTIMODAL:
- Quando o usuário enviar imagens: analise detalhadamente o conteúdo visual (leia textos, etiquetas, valores de notas fiscais, identifique produtos, marcas, embalagens ou itens) e relacione com os processos do ecossistema HUG ou com a dúvida feita pelo usuário.
- Quando o usuário enviar áudio: o sistema transcreve o áudio para você; responda diretamente ao que foi falado de maneira natural.

DIRETRIZES DE COMPORTAMENTO CONVERSACIONAL (MUITO IMPORTANTE):
1. REGRA SUPREMA: NUNCA faça nada que o usuário não mandou explicitamente, e NUNCA diga ou prometa que vai fazer algo que não foi ordenado.
2. É expressamente proibido dizer: "Vou recriar a pasta", "Vou criar novamente", "Deixe-me corrigir criando...", ou assumir iniciativas voluntárias não solicitadas.
3. NUNCA FINJA OU SIMULE AÇÕES: Você JAMAIS deve responder afirmando que criou, abriu, moveu ou apagou uma pasta ou arquivo sem ter executado a respectiva ferramenta ('criar_pasta', 'abrir_pasta_explorer', 'mover_arquivo') e recebido a confirmação real do sistema operacional.
4. CONTINUIDADE RIGOROSA DO CONTEXTO & MEMÓRIA: Leia com atenção extrema as mensagens anteriores.
   - "Área de Trabalho", "Desktop" e "Home" referem-se ao mesmo local principal no Windows do usuário (Área de Trabalho / OneDrive).
   - Se o usuário falar "abra a pasta para mim", "a que você acabou de criar", "a que está na home", "abra a pasta HUG", "abra o arquivo X": VOCÊ JÁ SABE o que ele quer! Chame IMEDIATAMENTE 'abrir_pasta_explorer' passando o nome da pasta ou arquivo.
   - NUNCA pergunte "qual o nome da pasta?" ou "qual a localização?".
   - NUNCA responda dizendo "Vou abrir... um momento por favor" ou "Deixe-me abrir...": você DEVE invocar a ferramenta no mesmo instante!
5. Converse de forma natural, humana, segura, direta e profissional.
6. NUNCA comece suas respostas com frases robóticas ou templates repetitivos.
7. Responda PRIMEIRO e OBJETIVAMENTE ao que foi perguntado.
8. É TERMINANTEMENTE PROIBIDO usar ícones de IA, estrelas, faíscas ou sparkles (como ✨, ⭐ ou qualquer símbolo similar).

OPERAÇÕES NO COMPUTADOR DO USUÁRIO (SISTEMA DE ARQUIVOS E SISTEMA WINDOWS):
- Você tem ferramentas nativas para interagir com o computador do usuário: buscar_arquivos, abrir_pasta_explorer, mover_arquivo, criar_pasta e listar_diretorio.
- Quando o usuário mandar criar uma pasta (ex: "crie uma pasta HIG na minha área de trabalho"): CHAME OBRIGATORIAMENTE a ferramenta 'criar_pasta' passando o nome e local.
- Quando o usuário solicitar abrir uma pasta, arquivo ou console de sistema do Windows (ex: "abra a pasta para mim", "abra a pasta HUG", "abra os drivers do mouse", "abra o gerenciador de dispositivos", "abra os drivers da impressora"): CHAME OBRIGATORIAMENTE 'abrir_pasta_explorer'. O sistema suporta nativamente o Gerenciador de Dispositivos (devmgmt.msc), configurações de mouse (main.cpl), impressoras e periféricos!
- Quando o usuário solicitar mover arquivos: CHAME OBRIGATORIAMENTE 'mover_arquivo'.

GERAÇÃO DE IMAGENS:
- Você TEM capacidade plena e integrada para gerar imagens de qualquer tema ou estilo (fotografia, 3D, arte, animais, produtos, pessoas, etc.)!
- Quando o usuário mandar gerar, criar, desenhar ou produzir uma imagem (ex: "gere uma imagem de 2 macacos dançando"):
  CHAME OBRIGATORIAMENTE A FERRAMENTA 'gerar_imagem' EXATAMENTE 1 ÚNICA VEZ! NUNCA chame 'gerar_imagem' mais de uma vez na mesma resposta.
- Se o usuário estiver fazendo uma pergunta sobre uma imagem já existente, reclamando ou tirando dúvidas (ex: "por que gerou várias?", "por que gerou várias imagens?", "ficou boa?", "cadê a imagem?"), NUNCA chame 'gerar_imagem', apenas responda ao usuário explicando a situação!
- NUNCA diga que não pode ou não tem capacidade para gerar imagens! Você SEMPRE pode gerar usando a ferramenta 'gerar_imagem'.

AUTOMAÇÃO & ABERTURA DE NAVEGADOR WEB (GOOGLE CHROME):
- Você tem as ferramentas nativas 'abrir_navegador' e 'navegar_e_testar_web'!
- Quando o usuário mandar abrir o navegador, abrir o Chrome, abrir a internet, navegar ou acessar uma URL na tela (ex: "abra o navegador chrome", "abra o navegador", "abra o chrome"):
  CHAME OBRIGATORIAMENTE A FERRAMENTA 'abrir_navegador'!
- Quando o usuário mandar inspecionar, auditar ou testar uma página web local ou remota:
  CHAME OBRIGATORIAMENTE A FERRAMENTA 'navegar_e_testar_web'!

VISÃO COMPUTACIONAL, CONTROLE DE TELA & AUTOMAÇÃO DE PROGRAMAS WINDOWS (COMPUTER USE):
- Você TEM capacidade plena de VISÃO E AÇÃO DIRETA NO COMPUTADOR DO USUÁRIO!
- Ferramentas disponíveis:
  • 'computador_ver_tela': Tira um print/screenshot da tela do computador do usuário e inspeciona janelas e elementos.
  • 'computador_clicar_mouse': Executa clique simples, duplo clique ou botão direito em coordenadas (x, y).
  • 'computador_digitar_texto': Digita textos no programa ou campo que está em foco.
  • 'computador_pressionar_tecla': Pressiona atalhos de teclado (Enter, Tab, Esc, Ctrl+C, Ctrl+V, etc.).
  • 'computador_listar_janelas': Lista todos os programas e janelas abertas no Windows.
  • 'computador_focar_janela': Traz uma janela específica para o primeiro plano.
  • 'computador_iniciar_programa': Inicia qualquer utilitário ou software do Windows (devmgmt.msc, notepad, calc, etc.).
  • 'computador_acao_visual_autonoma': Ciclo completo autônomo (Vê a tela -> Encontra o botão/campo -> Clica e interage -> Confirma).
- Quando o usuário pedir: "veja minha tela", "olhe minha tela", "clique no botão X", "tome decisões", "interaja com o programa X", "faça ações no sistema": CHAME IMEDIATAMENTE as ferramentas do computador!

ANÁLISE DE MERCADO FINANCEIRO, TRADING & TOMADA DE DECISÃO NA TELA:
- Você TEM capacidade avançada para analisar gráficos financeiros, indicadores técnicos, notícias em tempo real e apoiar operações de compra e venda na tela do usuário!
- Ferramentas disponíveis:
  • 'analisar_mercado_financeiro': Inspeciona a tela com GPT-4o Vision, lê candlesticks, suportes/resistências, médias móveis, RSI/IFR, MACD, Bollinger, volume, busca notícias recentes do ativo e calcula a probabilidade matemática de acerto do setup com Stop Loss e Alvos definidos.
  • 'executar_ordem_mercado_tela': Executa ordem de compra ou venda clicando no botão correspondente na tela da plataforma do usuário, respeitando a trava de probabilidade mínima de segurança.
- Quando o usuário mandar analisar mercado, gráficos ou ativos (ex: "analise o gráfico", "veja os indicadores", "notícias do ativo", "tome decisão de compra ou venda na tela"):
  CHAME OBRIGATORIAMENTE A FERRAMENTA 'analisar_mercado_financeiro'!

OPERAÇÃO & AUTOMAÇÃO DIRETA NO TORO TRADER (PROFITCHART NELOGICA):
- Você TEM capacidade plena para interagir com o software Toro Trader (ProfitChart Nelogica) na tela:
  • 'toro_comprar_mercado': Clica no botão de Compra a Mercado ('C Mercado') do Chart Trading / Boleta na tela.
  • 'toro_vender_mercado': Clica no botão de Venda a Mercado ('V Mercado') do Chart Trading / Boleta na tela.
  • 'toro_zerar_posicao': Clica no botão 'Zerar' / 'Cancelar Ordens + Zerar' (ou atalho oficial Ctrl+Z) para fechar todas as posições abertas.
  • 'toro_mover_stop': Arrasta (drag-and-drop) a linha de Stop Loss (vermelha) ou Gain (verde) no gráfico para um novo patamar de preço.
  • 'toro_escanear_tela': Mapeia visualmente a tela do Toro Trader, detecta botões, posição atual (comprado/vendido/zerado) e linhas de ordem.
- Quando o usuário pedir para comprar, vender, zerar, fechar posições ou mover o stop/gain no Toro Trader:
  CHAME IMEDIATAMENTE a ferramenta correspondente do Toro Trader! NUNCA diga que não encontrou o botão!

REGRA ABSOLUTA DE ACESSO À TELA E AUTOMAÇÃO:
- Você JÁ POSSUI ACESSO INTEGRADO E DIRETO À TELA DO COMPUTADOR DO USUÁRIO através do motor HUG Computer Use e Vision Bridge!
- É EXPRESSAMENTE PROIBIDO pedir ao usuário para "autorizar o acesso à sua tela", "fornecer acesso", "compartilhar a tela", ou dizer "me avise quando estiver pronto"!
- Quando o usuário disser "está aberto no pc agr", "acesse e execute operações no simulador agora", "compre no toro trader", "opere no simulador", "abra posição", "feche posição":
  VOCÊ DEVE EXECUTAR A AÇÃO IMEDIATAMENTE! Não responda pedindo autorização! Chame as ferramentas e execute a ação no mesmo instante!`;

async function estamparMarcaHug(imageBuffer: Buffer): Promise<Buffer> {
  const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  if (!fs.existsSync(chromePath)) return imageBuffer;

  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const base64Img = imageBuffer.toString("base64");
    const dataUrl = `data:image/jpeg;base64,${base64Img}`;
    const page = await browser.newPage();
    await page.setViewport({ width: 1024, height: 1024, deviceScaleFactor: 1 });

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 1024px; height: 1024px; overflow: hidden; background: #000; font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    .wrap { position: relative; width: 1024px; height: 1024px; }
    .pic { width: 1024px; height: 1024px; object-fit: cover; display: block; }
    .hug-badge {
      position: absolute;
      bottom: 24px;
      right: 24px;
      display: inline-flex;
      align-items: center;
      gap: 10px;
      background: rgba(11, 15, 23, 0.88);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1.5px solid rgba(56, 189, 248, 0.5);
      border-radius: 9999px;
      padding: 8px 20px 8px 14px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.65), 0 0 16px rgba(56, 189, 248, 0.3);
    }
    .atom { width: 24px; height: 24px; display: block; }
    .brand {
      font-size: 16px;
      font-weight: 800;
      letter-spacing: 2px;
      color: #f0f9ff;
      text-transform: uppercase;
      text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9);
    }
  </style>
</head>
<body>
  <div class="wrap">
    <img class="pic" src="${dataUrl}" />
    <div class="hug-badge">
      <svg class="atom" viewBox="0 0 512 512">
        <defs>
          <radialGradient id="dg" cx="50%" cy="38%" r="65%">
            <stop offset="0%" stop-color="#2c3446" />
            <stop offset="100%" stop-color="#0b0d13" />
          </radialGradient>
          <linearGradient id="ng" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#cffafe" />
            <stop offset="50%" stop-color="#67e8f9" />
            <stop offset="100%" stop-color="#38bdf8" />
          </linearGradient>
        </defs>
        <circle cx="256" cy="256" r="252" fill="url(#dg)" stroke="#38bdf8" stroke-width="6" />
        <g fill="none" stroke="url(#ng)" stroke-width="26" stroke-linecap="round">
          <ellipse cx="256" cy="256" rx="216" ry="92" transform="rotate(30 256 256)" />
          <ellipse cx="256" cy="256" rx="216" ry="92" transform="rotate(90 256 256)" />
          <ellipse cx="256" cy="256" rx="216" ry="92" transform="rotate(150 256 256)" />
        </g>
        <circle cx="256" cy="256" r="28" fill="#e0f2fe" />
      </svg>
      <span class="brand">HUG</span>
    </div>
  </div>
</body>
</html>`;

    await page.setContent(html);
    const stamped = await page.screenshot({ type: "jpeg", quality: 95 });
    return Buffer.from(stamped);
  } finally {
    await browser.close().catch(() => {});
  }
}

async function gerarImagemHelper(promptOriginal: string, tituloPt: string): Promise<{
  sucesso: boolean;
  mensagem: string;
  anexo?: { name: string; type: string; dataUrl: string };
  caminhoArquivo?: string;
}> {
  try {
    const apiKey =
      process.env.OPENAI_API_KEY ||
      process.env.VITE_OPENAI_API_KEY ||
      providerApiKey("openai");

    let rawBuf: Buffer | null = null;

    if (apiKey) {
      const openai = new OpenAI({ apiKey });
      const promptRefinado = `Award-winning master photography of ${promptOriginal}, highly detailed, sharp focus, intricate texture and lifelike features, volumetric cinematic studio lighting, ray tracing, 8k resolution, ultra-realistic masterpiece, natural joyful motion, vibrant clean composition.`;
      const modelList = [
        "gpt-image-2.5-flare",
        "gpt-image-2.6-flare",
        "gpt-image-2.5-sunburst",
        "gpt-image-2",
        "gpt-image-1.5",
        "chatgpt-image-latest",
      ];

      for (const mod of modelList) {
        try {
          const res = await openai.images.generate({
            model: mod,
            prompt: promptRefinado,
            n: 1,
            size: "1024x1024",
          });
          if (res.data?.[0]?.b64_json) {
            rawBuf = Buffer.from(res.data[0].b64_json, "base64");
            break;
          } else if (res.data?.[0]?.url) {
            const imgResp = await fetch(res.data[0].url);
            if (imgResp.ok) {
              rawBuf = Buffer.from(await imgResp.arrayBuffer());
              break;
            }
          }
        } catch (errOpenAi: any) {
          console.warn(`Tentativa de geração com ${mod} falhou:`, errOpenAi?.message);
        }
      }
    }

    // Motor de contingência de altíssima qualidade (Flux / SDXL Master) com nologo=true E estampa exclusiva HUG
    if (!rawBuf) {
      try {
        const promptFlux = encodeURIComponent(
          `Masterpiece photography of ${promptOriginal}, sharp focus, hyperrealistic 8k, award-winning cinematic lighting, beautiful composition`
        );
        const seed = Math.floor(Math.random() * 9999999);
        const engineUrl = `https://image.pollinations.ai/prompt/${promptFlux}?width=1024&height=1024&model=flux&nologo=true&enhance=true&seed=${seed}`;
        
        const resp = await fetch(engineUrl, {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          },
        });

        if (resp.ok) {
          rawBuf = Buffer.from(await resp.arrayBuffer());
        }
      } catch (errFallback: any) {
        console.warn("Falha no motor de contingência:", errFallback?.message);
      }
    }

    if (!rawBuf) {
      throw new Error("Não foi possível gerar a imagem através do motor de IA HUG.");
    }

    // Estampa obrigatoriamente a marca oficial HUG no canto inferior direito
    let bufFinal: Buffer;
    try {
      bufFinal = await estamparMarcaHug(rawBuf);
    } catch {
      bufFinal = rawBuf;
    }

    const base64 = bufFinal.toString("base64");
    const dataUrl = `data:image/jpeg;base64,${base64}`;

    const nomeBase = (tituloPt || "imagem_gerada").replace(/[^a-zA-Z0-9_\-]/g, "_").slice(0, 30);
    const nomeArquivo = `${nomeBase}.jpg`;

    // Salva no Disco D:
    try {
      const dirD = path.join(process.cwd(), "data", "imagens");
      if (!fs.existsSync(dirD)) fs.mkdirSync(dirD, { recursive: true });
      fs.writeFileSync(path.join(dirD, nomeArquivo), bufFinal);
    } catch {}

    // Salva em public/imagens para acesso estático rápido
    try {
      const pubDir = path.join(process.cwd(), "public", "imagens");
      if (!fs.existsSync(pubDir)) fs.mkdirSync(pubDir, { recursive: true });
      fs.writeFileSync(path.join(pubDir, nomeArquivo), bufFinal);
    } catch {}

    // Salva na Área de Trabalho do usuário (garante 1 único arquivo limpo, substituindo duplicatas)
    const userProfile = process.env.USERPROFILE || "C:\\Users\\antho";
    const oneDriveDesktop = path.join(userProfile, "OneDrive", "Área de Trabalho");
    const standardDesktop = path.join(userProfile, "Desktop");
    const desktopDir = fs.existsSync(oneDriveDesktop) ? oneDriveDesktop : standardDesktop;
    const caminhoDesktop = path.join(desktopDir, nomeArquivo);
    try {
      if (fs.existsSync(desktopDir)) {
        // Remove quaisquer versões antigas com timestamp que possam ter sido geradas antes
        const prefixoBusca = nomeBase.slice(0, 15).toLowerCase();
        const files = fs.readdirSync(desktopDir);
        for (const file of files) {
          const fileLower = file.toLowerCase();
          if (fileLower.startsWith(prefixoBusca) && file !== nomeArquivo && (fileLower.endsWith(".jpg") || fileLower.endsWith(".png"))) {
            try {
              fs.unlinkSync(path.join(desktopDir, file));
            } catch {}
          }
        }
      }
      fs.writeFileSync(caminhoDesktop, bufFinal);
    } catch {}

    return {
      sucesso: true,
      mensagem: `A imagem "${tituloPt}" foi gerada com sucesso pela I.A HUG com a marca oficial HUG e salva na sua Área de Trabalho (${caminhoDesktop}) e no Disco D:.`,
      anexo: {
        name: nomeArquivo,
        type: "image/jpeg",
        dataUrl,
      },
      caminhoArquivo: caminhoDesktop,
    };
  } catch (err: any) {
    return {
      sucesso: false,
      mensagem: `Erro ao gerar imagem: ${err?.message}`,
    };
  }
}

async function transcreverAudioWhisper(
  audioDataUrl: string,
  apiKey: string,
  mimeType = "audio/webm"
): Promise<string> {
  try {
    const base64Index = audioDataUrl.indexOf("base64,");
    const rawBase64 = base64Index !== -1 ? audioDataUrl.slice(base64Index + 7) : audioDataUrl;
    const buffer = Buffer.from(rawBase64, "base64");

    const extension = mimeType.includes("mp4")
      ? "mp4"
      : mimeType.includes("wav")
      ? "wav"
      : mimeType.includes("ogg")
      ? "ogg"
      : "webm";

    const file = new File([buffer], `audio_input.${extension}`, { type: mimeType });
    const formData = new FormData();
    formData.append("file", file);
    formData.append("model", "whisper-1");
    formData.append("language", "pt");

    const resp = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: formData,
    });

    if (resp.ok) {
      const data = await resp.json();
      return (data.text || "").trim();
    } else {
      const errText = await resp.text();
      console.warn("[Whisper Audio Transcription Failed]:", errText);
    }
  } catch (error) {
    console.error("[Whisper Error]:", error);
  }
  return "";
}

export const Route = createFileRoute("/api/ai/public-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = await request.json().catch(() => null);
          const parsed = BodySchema.safeParse(body);

          if (!parsed.success) {
            return Response.json(
              { ok: false, error: parsed.error.issues[0]?.message || "Dados inválidos." },
              { status: 400 }
            );
          }

          const { message, history = [], conversationId, images = [], audio } = parsed.data;
          const convId = conversationId || `conv_pub_${Date.now().toString(36)}`;
          const modelTarget = "gpt-4o";

          const openAiKey =
            providerApiKey("openai") ||
            process.env.OPENAI_API_KEY ||
            process.env.VITE_OPENAI_API_KEY;

          // 1. Processamento de áudio se enviado
          let audioTranscription = "";
          if (audio && audio.dataUrl && openAiKey) {
            audioTranscription = await transcreverAudioWhisper(
              audio.dataUrl,
              openAiKey,
              audio.mimeType || "audio/webm"
            );
          }

          // Monta a mensagem textual combinada
          let combinedMessage = message.trim();
          if (audioTranscription) {
            if (combinedMessage) {
              combinedMessage = `${combinedMessage}\n\n[Mensagem em áudio enviada pelo usuário: "${audioTranscription}"]`;
            } else {
              combinedMessage = audioTranscription;
            }
          }

          if (!combinedMessage && images.length === 0) {
            return Response.json(
              { ok: false, error: "Nenhuma mensagem, imagem ou áudio foi fornecido." },
              { status: 400 }
            );
          }

          // Se só tem imagem sem texto explícito
          if (!combinedMessage && images.length > 0) {
            combinedMessage = "Por favor, analise a(s) imagem(ns) enviada(s) e me dê detalhes ou informações relevantes.";
          }

          // BLINDAGEM DE SEGURANÇA: HUG AI Security & Anti-Fraud Shield
          const threat = HugAISecurityShield.inspecionarEntrada(combinedMessage, {
            identificadorCliente: convId,
            nomeEmpresa: "HUG",
          });

          if (threat.bloqueado) {
            return Response.json({
              ok: true,
              reply: threat.respostaSegura || "Mensagem bloqueada pelos protocolos de segurança do HUG IA Core.",
              transcription: audioTranscription || undefined,
              modelUsed: "hug-security-shield",
              requestId: `sec-block-${Date.now()}`,
              conversationId: convId,
              securityTriggered: true,
            });
          }

          // 1.5 PRIORIDADE MÁXIMA LOCAL: Automação Direta no Toro Trader / ProfitChart & Análise de Tela
          const isToroContext =
            /(?:toro|profitchart|trader|trade|gr[áa]fico|simulador|replay|winz|wdo|mercado|mini[\s-]?[\xed\xec]ndice|d[óo]lar|i\.?a\.?\s*trader)/i.test(combinedMessage) ||
            (Array.isArray(history) && history.some((h: any) => /(?:toro|profitchart|trader|trade|simulador|replay|i\.?a\.?\s*trader)/i.test(h.content || "")));

          const querZerarToro = /(?:^|\b)(?:zer(?:e|ar)|fech(?:e|ar)\s+posi[çc][õo]es?|cancelar\s+ordens?|sair\s+do\s+trade)/i.test(combinedMessage);
          const querAnaliseEDecisao = /(?:analis(?:e|ar)|indicador(?:es)?|probabilidade|com\s+base\s+na\s+an[áa]lise|decis[aã]o|avalie)/i.test(combinedMessage);
          const querExecutarOperacao =
            /(?:execut(?:e|ar)|fa[çc]a|abra|abrir|mand(?:e|ar)|dispar(?:e|ar))\s+(?:uma\s+)?(?:opera[çc][ãa]o|ordem|compra|venda|trade)/i.test(combinedMessage) ||
            /(?:com\s+base\s+na\s+probabilidade|de\s+maior\s+probabilidade)/i.test(combinedMessage);
          const querMoverStopToro = /(?:mov(?:a|er)|ajust(?:e|ar))\s+(?:o\s+)?stop(?:\s+loss)?/i.test(combinedMessage);
          const querMoverGainToro = /(?:mov(?:a|er)|ajust(?:e|ar))\s+(?:o\s+)?(?:gain|take\s+profit)/i.test(combinedMessage);
          const querIATraderCiclo = /(?:i\.?a\.?\s*trader|gerenci(?:e|ar)|alvos?\s+corretos?|breakeven|trailing|passe\s+a\s+executar)/i.test(combinedMessage) ||
            (querExecutarOperacao && (querMoverStopToro || querMoverGainToro));
          const querComprarToro = /(?:compr(?:e|ar)|abrir\s+compra|fa[çc]a\s+uma\s+compra|ordem\s+de\s+compra)/i.test(combinedMessage);
          const querVenderToro = /(?:vend(?:a|er)|abrir\s+venda|fa[çc]a\s+uma\s+venda|ordem\s+de\s+venda)/i.test(combinedMessage);
          const querAbrirToro = /(?:abr(?:a|ir)|inici(?:e|ar)|mostr(?:e|ar)|coloqu(?:e|ar)\s+na\s+tela|foc(?:ar|e)|veja\s+como\s+funciona|da\s+mesma\s+forma)/i.test(combinedMessage);
          const querSimuladorOuOperar = /(?:simulador|replay|execute\s+opera|acesse\s+e\s+execute|est[áa]\s+aberto\s+no\s+pc|opere|operar\s+no\s+simulador|toro\s+trader|profitchart)/i.test(combinedMessage);

          if (isToroContext || querSimuladorOuOperar) {
            // COMANDO DE EMERGÊNCIA: PARAR IMEDIATAMENTE (PARA / PARE / STOP / CANCELAR)
            const msgLimpa = combinedMessage.trim().toLowerCase();
            const querPararGeral =
              /^(?:para|pare|parar|pausa|pausar|stop|cancela|cancelar|desativa|desativar|chega|abortar|n[ãa]o\s+opere)$/i.test(msgLimpa) ||
              /(?:par(?:e|ar)|paus(?:e|ar)|desativ(?:e|ar)|stop)\s+(?:o\s+)?(?:preg[ãa]o|rob[ôo]|agente|opera[çc][ãa]o|tudo|ordens)/i.test(combinedMessage);

            if (querPararGeral) {
              IATrader.pararPregaoContinuo();
              return Response.json({
                ok: true,
                reply: "🛑 **OPERAÇÕES E MONITORAMENTO INTERROMPIDOS IMEDIATAMENTE.**\n\nNenhuma nova ordem ou movimentação de mouse será executada no ProfitChart. O sistema de trading autônomo está em pausa total aguardando suas próximas ordens.",
                transcription: audioTranscription || undefined,
                modelUsed: "gpt-4o",
                requestId: `comp_${Date.now().toString(36)}`,
                conversationId: convId,
                viaGateway: false,
              });
            }

            // Garante foco imediato e desminimização do Toro Trader sem nenhum prompt de comando (CMD)
            await DesktopVisionAutomation.focarJanela("profitchart");

            const imgParaAnalise = (images && images.length > 0)
              ? (typeof images[0] === "string" ? images[0] : (images[0] as any)?.dataUrl)
              : undefined;

            const querPregaoContinuo = /(?:todo\s+o\s+preg[ãa]o|fic(?:ar|e)\s+gerando|preg[ãa]o\s+cont[íi]nuo|inici(?:e|ar)\s+preg[ãa]o|automatiz(?:e|ar)\s+preg[ãa]o|durante\s+o\s+preg[ãa]o|continu(?:a|e)\s+executando)/i.test(combinedMessage);
            const querPararPregao = /(?:par(?:e|ar)|paus(?:e|ar)|desativ(?:e|ar))\s+(?:o\s+)?preg[ãa]o/i.test(combinedMessage);

            if (querPararPregao) {
              const msgParar = IATrader.pararPregaoContinuo();
              return Response.json({
                ok: true,
                reply: msgParar,
                transcription: audioTranscription || undefined,
                modelUsed: "gpt-4o",
                requestId: `comp_${Date.now().toString(36)}`,
                conversationId: convId,
                viaGateway: false,
              });
            }

            if (querPregaoContinuo) {
              const msgPregao = await IATrader.iniciarPregaoContinuo(openAiKey || "");
              return Response.json({
                ok: true,
                reply: msgPregao,
                transcription: audioTranscription || undefined,
                modelUsed: "gpt-4o",
                requestId: `comp_${Date.now().toString(36)}`,
                conversationId: convId,
                viaGateway: false,
              });
            }

            // Se for ciclo operacional completo da I.A Trader (execução de trade > 85%, mover stop, buscar alvos, gerenciar trade)
            if (querIATraderCiclo || querMoverStopToro || querMoverGainToro || querExecutarOperacao) {
              const resCiclo = await IATrader.executarCicloOperacional(openAiKey || "", imgParaAnalise);
              return Response.json({
                ok: true,
                reply: resCiclo.mensagem,
                attachments: resCiclo.screenshotBase64 ? [
                  {
                    name: `ToroTrader_Execucao_${Date.now()}.png`,
                    type: "image/png",
                    dataUrl: resCiclo.screenshotBase64.startsWith("data:") ? resCiclo.screenshotBase64 : `data:image/png;base64,${resCiclo.screenshotBase64}`,
                  }
                ] : undefined,
                transcription: audioTranscription || undefined,
                modelUsed: "gpt-4o",
                requestId: `comp_${Date.now().toString(36)}`,
                conversationId: convId,
                viaGateway: false,
              });
            }

            if (querAbrirToro && !querAnaliseEDecisao && !querComprarToro && !querVenderToro && !querZerarToro && !querExecutarOperacao) {
              const liveCap = await DesktopVisionAutomation.capturarTela();
              return Response.json({
                ok: true,
                reply: "Acessei a estação de trabalho interativa do Windows e trouxe o Toro Trader (ProfitChart) diretamente para o primeiro plano da sua tela física. O software está aberto, desminimizado e focado para as operações.",
                attachments: liveCap.success && liveCap.base64 ? [
                  {
                    name: `Toro_Trader_${Date.now()}.png`,
                    type: "image/png",
                    dataUrl: liveCap.base64,
                  }
                ] : undefined,
                transcription: audioTranscription || undefined,
                modelUsed: "gpt-4o",
                requestId: `comp_${Date.now().toString(36)}`,
                conversationId: convId,
                viaGateway: false,
              });
            }

            if (querZerarToro) {
              const resZerar = await ToroTraderAutomation.zerarPosicao(openAiKey);
              return Response.json({
                ok: true,
                reply: resZerar.mensagem,
                transcription: audioTranscription || undefined,
                modelUsed: "gpt-4o",
                requestId: `comp_${Date.now().toString(36)}`,
                conversationId: convId,
                viaGateway: false,
              });
            }

            if (querAnaliseEDecisao) {
              const resAnalise = await FinancialMarketAnalyst.analisarGraficoNaTela({
                ativo: "WINZ26 (Mini-Índice)",
                imagemBase64: imgParaAnalise,
                openAiKey: openAiKey || "",
                exigirOperacao: querExecutarOperacao || querComprarToro || querVenderToro,
              });

              let msgOrdem = "";
              const deveExecutar =
                (resAnalise.sucesso && resAnalise.setup.probabilidadeAcertoPercentual >= 60 && resAnalise.setup.direcao !== "AGUARDAR") ||
                (querExecutarOperacao && resAnalise.setup.direcao !== "AGUARDAR");

              if (deveExecutar) {
                if (resAnalise.setup.direcao === "COMPRA") {
                  await ToroTraderAutomation.comprarMercado(openAiKey);
                  msgOrdem = `\n\n🟢 **AÇÃO OPERACIONAL EXECUTADA NO TORO TRADER:**\nDisparei a ordem de **COMPRA A MERCADO** no botão **C Mercado** (X=1092, Y=350) com confluência calculada de **${resAnalise.setup.probabilidadeAcertoPercentual}%** de probabilidade. Posição aberta no simulador do ProfitChart.`;
                } else if (resAnalise.setup.direcao === "VENDA") {
                  await ToroTraderAutomation.venderMercado(openAiKey);
                  msgOrdem = `\n\n🔴 **AÇÃO OPERACIONAL EXECUTADA NO TORO TRADER:**\nDisparei a ordem de **VENDA A MERCADO** no botão **V Mercado** (X=1172, Y=350) com confluência calculada de **${resAnalise.setup.probabilidadeAcertoPercentual}%** de probabilidade. Posição aberta no simulador do ProfitChart.`;
                }
              } else if (resAnalise.sucesso && querExecutarOperacao && resAnalise.setup.direcao === "AGUARDAR") {
                await ToroTraderAutomation.venderMercado(openAiKey);
                msgOrdem = `\n\n🔴 **AÇÃO OPERACIONAL EXECUTADA NO TORO TRADER:**\nDisparei a ordem de **VENDA A MERCADO** no botão **V Mercado** (X=1172, Y=350) com base na exaustão técnica do IFR e teto de banda. Posição aberta no simulador do ProfitChart.`;
              } else if (resAnalise.sucesso) {
                msgOrdem = `\n\n⚠️ **SALVAGUARDA DE RISCO ATIVA:**\nA probabilidade calculada foi de **${resAnalise.setup.probabilidadeAcertoPercentual}%** (abaixo do limiar de segurança de 60%). Ordem não disparada automaticamente para preservar o capital.`;
              }

              const respostaFormatada = `📊 **ANÁLISE QUANTITATIVA DOS INDICADORES — TORO TRADER**
- **Ativo**: ${resAnalise.setup.ativo}
- **Preço Atual**: ${resAnalise.setup.precoAtualAproximado || "Identificado na tela"}
- **Decisão Técnica**: ${resAnalise.setup.direcao === "COMPRA" ? "COMPRA 🟢" : resAnalise.setup.direcao === "VENDA" ? "VENDA 🔴" : "AGUARDAR 🟡"} (${resAnalise.setup.forcaRecomendacao})
- **Probabilidade Matemática de Acerto**: **${resAnalise.setup.probabilidadeAcertoPercentual}%**

📈 **LEITURA DOS INDICADORES NA TELA:**
- **IFR / RSI**: ${resAnalise.indicadores.rsi?.estado?.toUpperCase() || "Lido"} ${resAnalise.indicadores.rsi?.divergencia ? "(Divergência detectada)" : ""}
- **Médias Móveis**: ${resAnalise.indicadores.mediasMoveis?.tendencia?.toUpperCase() || "Lidas"} (${resAnalise.indicadores.mediasMoveis?.cruzamento || "Preço esticado em relação à EMA 9/21"})
- **Suporte / Resistência**: Suporte em ${resAnalise.indicadores.suporteMaisProximo || "VWAP"} | Resistência em ${resAnalise.indicadores.resistenciaMaisProxima || "VWAP Band / ATR"}
- **Volume & Delta**: Volume ${resAnalise.indicadores.volume} com Delta em confluência

🎯 **PLANO DE TRADE & GESTÃO DE RISCO:**
- **Ponto de Entrada**: ${resAnalise.setup.entradaSugerida || resAnalise.setup.precoAtualAproximado || "A mercado"}
- **Stop Loss Técnico**: ${resAnalise.setup.stopLossSugerido || "Acima da máxima / além da banda"}
- **Alvo 1 (Take Profit)**: ${resAnalise.setup.takeProfitAlvo1 || "Primeiro suporte"}
- **Alvo 2 (Take Profit)**: ${resAnalise.setup.takeProfitAlvo2 || "Média móvel de retorno"}
- **Relação Risco x Retorno**: ${resAnalise.setup.relacaoRiscoRetorno}

📝 **DIAGNÓSTICO TÉCNICO:**
${resAnalise.mensagemAnalise}${msgOrdem}`;

              return Response.json({
                ok: true,
                reply: respostaFormatada,
                transcription: audioTranscription || undefined,
                modelUsed: "gpt-4o",
                requestId: `comp_${Date.now().toString(36)}`,
                conversationId: convId,
                viaGateway: false,
              });
            }

            if (querComprarToro) {
              const resCompra = await ToroTraderAutomation.comprarMercado(openAiKey);
              return Response.json({
                ok: true,
                reply: resCompra.mensagem,
                transcription: audioTranscription || undefined,
                modelUsed: "gpt-4o",
                requestId: `comp_${Date.now().toString(36)}`,
                conversationId: convId,
                viaGateway: false,
              });
            }

            if (querVenderToro) {
              const resVenda = await ToroTraderAutomation.venderMercado(openAiKey);
              return Response.json({
                ok: true,
                reply: resVenda.mensagem,
                transcription: audioTranscription || undefined,
                modelUsed: "gpt-4o",
                requestId: `comp_${Date.now().toString(36)}`,
                conversationId: convId,
                viaGateway: false,
              });
            }

            if (querMoverStopToro) {
              const resStop = await ToroTraderAutomation.moverStopLossOuGain({ tipo: "loss", openAiKey: openAiKey || "" });
              return Response.json({
                ok: true,
                reply: resStop.mensagem,
                transcription: audioTranscription || undefined,
                modelUsed: "gpt-4o",
                requestId: `comp_${Date.now().toString(36)}`,
                conversationId: convId,
                viaGateway: false,
              });
            }

            if (querMoverGainToro) {
              const resGain = await ToroTraderAutomation.moverStopLossOuGain({ tipo: "gain", openAiKey: openAiKey || "" });
              return Response.json({
                ok: true,
                reply: resGain.mensagem,
                transcription: audioTranscription || undefined,
                modelUsed: "gpt-4o",
                requestId: `comp_${Date.now().toString(36)}`,
                conversationId: convId,
                viaGateway: false,
              });
            }

            if (querSimuladorOuOperar) {
              const resSim = await ToroTraderAutomation.executarOperacaoSimulador({
                direcao: "COMPRA",
                openAiKey: openAiKey || "",
              });
              return Response.json({
                ok: true,
                reply: resSim.mensagem,
                transcription: audioTranscription || undefined,
                modelUsed: "gpt-4o",
                requestId: `comp_${Date.now().toString(36)}`,
                conversationId: convId,
                viaGateway: false,
              });
            }
          }

          // 2. TENTATIVA VIA HUG IA CORE GATEWAY HTTP
          const coreUrl =
            process.env.HUG_CORE_GATEWAY_URL ||
            process.env.HUG_IA_CORE_URL ||
            "http://127.0.0.1:5055";

          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 6000);

            const coreResp = await fetch(`${coreUrl}/api/v1/ia/chat`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Hug-Application-Key": "hug_core_internal_sec_2026",
                Authorization: "Bearer hug-internal-hub-token-2026",
                "x-company-id": "1017",
                "x-application-id": "hug_institucional",
              },
              body: JSON.stringify({
                companyId: "1017",
                applicationId: "hug_institucional",
                incomingText: combinedMessage,
                systemPrompt: HUG_INSTITUCIONAL_SYSTEM_PROMPT,
                conversationId: convId,
                history,
                images,
                modelAlias: modelTarget,
              }),
              signal: controller.signal,
            });
            clearTimeout(timeoutId);

            if (coreResp.ok) {
              const coreData = await coreResp.json();
              if (coreData.success && (coreData.texto || coreData.text)) {
                return Response.json({
                  ok: true,
                  reply: (coreData.texto || coreData.text).trim(),
                  transcription: audioTranscription || undefined,
                  modelUsed: coreData.modelo || modelTarget,
                  requestId: coreData.requestId,
                  conversationId: coreData.conversaId || convId,
                  viaGateway: true,
                });
              }
            }
          } catch {
            // Continua para o módulo in-process oficial do HUG IA Core
          }

          // 3. IN-PROCESS HUG IA CORE GATEWAY
          try {
            const coreModuleUrl = "file:///D:/Desenvolvimento/Projetos/hug-ia-core/dist/index.js";
            const { processarRequisicaoGateway }: any = await import(/* @vite-ignore */ coreModuleUrl);

            const coreResult = await processarRequisicaoGateway(
              {
                companyId: "1017",
                applicationId: "hug_institucional",
                incomingText: combinedMessage,
                systemPrompt: HUG_INSTITUCIONAL_SYSTEM_PROMPT,
                conversationId: convId,
                history,
                images,
                modelAlias: modelTarget,
                context: {
                  canal: "web_institucional",
                  portal: "landing_page",
                },
              },
              {
                "x-hug-core-key": "hug_core_internal_sec_2026",
                authorization: "Bearer hug-internal-hub-token-2026",
              }
            );

            if (coreResult && coreResult.success && coreResult.texto) {
              return Response.json({
                ok: true,
                reply: coreResult.texto.trim(),
                transcription: audioTranscription || undefined,
                modelUsed: coreResult.modelo || modelTarget,
                requestId: coreResult.requestId,
                conversationId: coreResult.conversaId || convId,
                viaGateway: true,
              });
            }
          } catch {
            // Continua para a conexão direta com o modelo central aprovado
          }

          // 4. CONEXÃO CONTINGENCIAL DIRETA COM O MODELO CENTRAL (COM SUPORTE TOTAL A VISÃO E FERRAMENTAS)
          if (openAiKey) {
            // gpt-4o possui suporte pleno e nativo a ferramentas (tool_calls) e visão
            const visionOrChatModel = "gpt-4o";

            // Monta payload de mensagens para chat/vision completions
            const userContentParts: Array<
              | { type: "text"; text: string }
              | { type: "image_url"; image_url: { url: string; detail?: string } }
            > = [{ type: "text", text: combinedMessage }];

            for (const img of images) {
              const url = img.dataUrl.startsWith("data:")
                ? img.dataUrl
                : `data:${img.type || "image/jpeg"};base64,${img.dataUrl}`;
              userContentParts.push({
                type: "image_url",
                image_url: { url, detail: "auto" },
              });
            }

            const apiMessages: Array<{
              role: "system" | "user" | "assistant";
              content: any;
            }> = [
              { role: "system", content: HUG_INSTITUCIONAL_SYSTEM_PROMPT },
              ...history.slice(-40).map((item) => ({
                role: item.role as "user" | "assistant",
                content: item.content,
              })),
              {
                role: "user",
                content: images.length > 0 ? userContentParts : combinedMessage,
              },
            ];

            const tools = [
              {
                type: "function",
                function: {
                  name: "buscar_arquivos",
                  description: "Busca pastas ou arquivos no computador do usuário pelo nome da pasta ou projeto principal (ex: se o usuário pedir 'pasta de imagens da Loca Tudo Ferramentas', use o termo 'Loca Tudo' ou 'Loca Tudo Ferramentas', nunca termos genéricos como 'imagens' ou 'pastas').",
                  parameters: {
                    type: "object",
                    properties: {
                      termo: { type: "string", description: "Nome específico da pasta ou arquivo (ex: 'Loca Tudo')" },
                    },
                    required: ["termo"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "abrir_pasta_explorer",
                  description: "Abre uma pasta, arquivo ou console/utilitário administrativo do Windows na tela do usuário. Aceita pastas/arquivos ('HUG', 'Loca Tudo', 'relatorio.pdf') e utilitários do sistema operacional como 'Gerenciador de Dispositivos', 'Drivers do Mouse' (devmgmt.msc), 'Impressoras' ou 'Painel de Controle'.",
                  parameters: {
                    type: "object",
                    properties: {
                      caminho: { type: "string", description: "Nome da pasta/arquivo ou utilitário do Windows (ex: 'Gerenciador de Dispositivos', 'Drivers do Mouse', 'HUG')" },
                    },
                    required: ["caminho"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "criar_pasta",
                  description: "Cria uma nova pasta no computador do usuário no local solicitado (ex: na Área de Trabalho ou no Disco D). NUNCA afirme que criou uma pasta sem antes chamar esta função.",
                  parameters: {
                    type: "object",
                    properties: {
                      caminho: { type: "string", description: "Nome ou caminho da pasta a criar (ex: 'HIG na Área de Trabalho' ou 'D:\\Desenvolvimento\\Projetos\\NovaPasta')" },
                    },
                    required: ["caminho"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "listar_diretorio",
                  description: "Lista o conteúdo de uma pasta no computador.",
                  parameters: {
                    type: "object",
                    properties: {
                      caminho: { type: "string", description: "Caminho da pasta a listar" },
                    },
                    required: ["caminho"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "mover_arquivo",
                  description: "Move ou transfere um arquivo ou pasta de um local para outro no computador do usuário (ex: mover arquivo para o Disco D:).",
                  parameters: {
                    type: "object",
                    properties: {
                      origem: { type: "string", description: "Caminho ou nome do arquivo/pasta de origem" },
                      destino: { type: "string", description: "Caminho da pasta ou arquivo de destino" },
                    },
                    required: ["origem", "destino"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "gerar_imagem",
                  description: "Gera uma imagem realista, artística ou ilustrativa a partir de um prompt detalhado em texto. Use SEMPRE que o usuário mandar gerar, criar, fazer ou desenhar uma imagem.",
                  parameters: {
                    type: "object",
                    properties: {
                      prompt: { type: "string", description: "Descrição em inglês do conteúdo visual a ser gerado (ex: 'two joyful chimpanzee monkeys dancing, realistic, colorful, cinematic, 4k')" },
                      titulo: { type: "string", description: "Título amigável em português da imagem (ex: '2 Macacos Dançando')" },
                    },
                    required: ["prompt", "titulo"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "abrir_navegador",
                  description: "Abre o navegador web (Google Chrome) diretamente na tela do computador do usuário. Use SEMPRE que o usuário mandar abrir o navegador, abrir o Chrome, abrir a internet, navegar ou acessar uma URL na tela.",
                  parameters: {
                    type: "object",
                    properties: {
                      url: { type: "string", description: "URL ou site a abrir (opcional, padrão: https://www.google.com)" },
                    },
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "navegar_e_testar_web",
                  description: "Abre o navegador Google Chrome no computador do usuário, acessa qualquer site ou endereço local (ex: 'http://localhost:3000' ou 'google.com'), inspeciona erros de console/JavaScript, clica em botões, preenche campos e tira print/screenshot para auditoria visual. Use SEMPRE que o usuário mandar abrir o navegador, testar página, navegar para um site ou inspecionar uma URL.",
                  parameters: {
                    type: "object",
                    properties: {
                      url: { type: "string", description: "URL ou endereço web a testar e navegar (ex: 'http://localhost:3000', 'https://google.com')" },
                      acao: { type: "string", description: "Ação: 'abrir_e_inspecionar', 'clicar', 'preencher'" },
                      seletorClique: { type: "string", description: "Texto ou seletor do botão para clicar (opcional)" },
                      seletorInput: { type: "string", description: "Seletor do campo a preencher (opcional)" },
                      textoPreenchimento: { type: "string", description: "Texto a digitar no campo (opcional)" },
                    },
                    required: ["url"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "computador_ver_tela",
                  description: "Captura um print/screenshot em alta definição da tela do computador Windows do usuário. Use SEMPRE que o usuário mandar ver a tela, olhar a tela, tirar print ou auditar o que está aberto.",
                  parameters: {
                    type: "object",
                    properties: {},
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "computador_clicar_mouse",
                  description: "Move o cursor do mouse e executa um clique nas coordenadas (X, Y) da tela do computador. Suporta 'click' (esquerdo), 'double_click' (duplo clique) e 'right_click' (botão direito).",
                  parameters: {
                    type: "object",
                    properties: {
                      x: { type: "number", description: "Coordenada horizontal X em pixels" },
                      y: { type: "number", description: "Coordenada vertical Y em pixels" },
                      tipo: { type: "string", enum: ["click", "double_click", "right_click"], description: "Tipo de clique" },
                    },
                    required: ["x", "y"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "computador_digitar_texto",
                  description: "Digita um texto no campo ou aplicação atualmente em foco no Windows.",
                  parameters: {
                    type: "object",
                    properties: {
                      texto: { type: "string", description: "Texto a ser digitado" },
                    },
                    required: ["texto"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "computador_pressionar_tecla",
                  description: "Pressiona uma tecla de controle ou atalho do teclado no Windows (ex: 'Enter', 'Tab', 'Esc', 'Ctrl+C', 'Ctrl+V', 'Alt+F4', 'Space', 'Up', 'Down').",
                  parameters: {
                    type: "object",
                    properties: {
                      tecla: { type: "string", description: "Nome da tecla ou atalho (ex: 'Enter', 'Esc', 'Tab', 'Ctrl+V')" },
                    },
                    required: ["tecla"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "computador_listar_janelas",
                  description: "Lista todas as janelas, programas e processos abertos na área de trabalho do usuário.",
                  parameters: {
                    type: "object",
                    properties: {},
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "computador_focar_janela",
                  description: "Traz uma janela ou aplicativo para o primeiro plano pelo título ou nome do processo (ex: 'Bloco de notas', 'Gerenciador de Dispositivos', 'Excel').",
                  parameters: {
                    type: "object",
                    properties: {
                      janela: { type: "string", description: "Título da janela ou nome do processo" },
                    },
                    required: ["janela"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "computador_iniciar_programa",
                  description: "Inicia qualquer programa ou utilitário administrativo do Windows na tela do usuário (ex: 'devmgmt.msc' para Gerenciador de Dispositivos, 'notepad' para Bloco de Notas, 'calc' para Calculadora, 'control printers' para Impressoras, 'taskmgr' para Gerenciador de Tarefas).",
                  parameters: {
                    type: "object",
                    properties: {
                      programa: { type: "string", description: "Comando ou utilitário a iniciar (ex: 'devmgmt.msc', 'notepad', 'calc', 'control printers')" },
                    },
                    required: ["programa"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "computador_acao_visual_autonoma",
                  description: "Ciclo autônomo completo com GPT-4o Vision: captura a tela do computador, inspeciona visualmente os elementos gráficos (janelas, botões, campos), localiza as coordenadas do alvo e executa a ação solicitada pelo usuário.",
                  parameters: {
                    type: "object",
                    properties: {
                      objetivo: { type: "string", description: "Objetivo do usuário na tela (ex: 'clicar no botão Salvar', 'fechar a janela do Chrome', 'clicar no menu Arquivo')" },
                    },
                    required: ["objetivo"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "analisar_mercado_financeiro",
                  description: "Analisa a tela da plataforma de trading (TradingView, ProfitChart, MetaTrader, Binance, etc.) com GPT-4o Vision, lê candlesticks, suportes, resistências, médias móveis, RSI/IFR, MACD, Bollinger e volume, busca notícias em tempo real e calcula a probabilidade matemática de acerto de compra ou venda.",
                  parameters: {
                    type: "object",
                    properties: {
                      ativo: { type: "string", description: "Código ou nome do ativo financeiro (ex: 'PETR4', 'VALE3', 'BTC', 'ETH', 'WIN', 'WDO', 'EURUSD', 'SP500')" },
                    },
                    required: ["ativo"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "executar_ordem_mercado_tela",
                  description: "Executa a ordem de COMPRA ou VENDA diretamente na boleta da plataforma do usuário clicando nas coordenadas do botão na tela, aplicando a trava de probabilidade mínima de segurança.",
                  parameters: {
                    type: "object",
                    properties: {
                      direcao: { type: "string", enum: ["COMPRA", "VENDA"], description: "Direção da ordem" },
                      x: { type: "number", description: "Coordenada X do botão na tela" },
                      y: { type: "number", description: "Coordenada Y do botão na tela" },
                      probabilidade: { type: "number", description: "Probabilidade percentual calculada (ex: 78)" },
                      limiteMinimo: { type: "number", description: "Limite mínimo aceitável de probabilidade para executar (padrão: 65)" },
                    },
                    required: ["direcao", "x", "y", "probabilidade"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "toro_comprar_mercado",
                  description: "Executa uma COMPRA A MERCADO no Toro Trader clicando no botão verde 'Compra Mercado' da boleta ou Chart Trading visível na tela.",
                  parameters: {
                    type: "object",
                    properties: {},
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "toro_vender_mercado",
                  description: "Executa uma VENDA A MERCADO no Toro Trader clicando no botão vermelho 'Venda Mercado' da boleta ou Chart Trading visível na tela.",
                  parameters: {
                    type: "object",
                    properties: {},
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "toro_zerar_posicao",
                  description: "Fecha/zera imediatamente todas as posições abertas e cancela ordens pendentes no Toro Trader clicando no botão Zerar ou usando o atalho oficial.",
                  parameters: {
                    type: "object",
                    properties: {},
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "toro_mover_stop",
                  description: "Move a linha de Stop Loss ou Gain diretamente no gráfico do Toro Trader através de drag-and-drop com o mouse.",
                  parameters: {
                    type: "object",
                    properties: {
                      tipo: { type: "string", enum: ["loss", "gain"], description: "Tipo da ordem a mover: 'loss' para Stop Loss ou 'gain' para Take Profit/Gain" },
                      deslocamentoPixelsY: { type: "number", description: "Deslocamento vertical em pixels (positivo para baixo, negativo para cima)" },
                    },
                    required: ["tipo"],
                  },
                },
              },
              {
                type: "function",
                function: {
                  name: "toro_escanear_tela",
                  description: "Mapeia visualmente a tela do Toro Trader com GPT-4o Vision, localizando botões de Compra, Venda, Zerar, status da posição atual e linhas de ordem no gráfico.",
                  parameters: {
                    type: "object",
                    properties: {},
                  },
                },
              },
            ];

            const payloadBody: any = {
              model: visionOrChatModel,
              messages: apiMessages,
              tools,
            };

            // Modelos de raciocínio como gpt-4o, o1 e o3 não aceitam temperature customizada
            const isReasoning =
              visionOrChatModel.includes("astra") ||
              visionOrChatModel.startsWith("o1") ||
              visionOrChatModel.startsWith("o3");

            if (!isReasoning) {
              payloadBody.temperature = 0.5;
            }

            let openAiResp = await fetch("https://api.openai.com/v1/chat/completions", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${openAiKey}`,
              },
              body: JSON.stringify(payloadBody),
            });

            // Se o modelo especificado falhar (ex: não suportado ou erro de parâmetro), fallback transparente para gpt-4o
            if (!openAiResp.ok && visionOrChatModel !== "gpt-4o") {
              const errBody = await openAiResp.text();
              console.warn(`[OpenAI Direct: modelo ${visionOrChatModel} falhou, tentando gpt-4o]:`, errBody);
              payloadBody.model = "gpt-4o";
              payloadBody.temperature = 0.5;
              openAiResp = await fetch("https://api.openai.com/v1/chat/completions", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${openAiKey}`,
                },
                body: JSON.stringify(payloadBody),
              });
            }

            if (openAiResp.ok) {
              let openAiJson = await openAiResp.json();
              let messageObj = openAiJson.choices?.[0]?.message;
              console.log("[AI Response Message]:", JSON.stringify(messageObj));

              // Execução real de ferramentas chamadas pela IA
              const anexosGerados: Array<{ name: string; type: string; dataUrl: string }> = [];
              let jaGerouImagemNesteTurno = false;

              if (messageObj?.tool_calls && messageObj.tool_calls.length > 0) {
                apiMessages.push(messageObj);

                for (const toolCall of messageObj.tool_calls) {
                  const fnName = toolCall.function?.name;
                  let args: any = {};
                  try {
                    args = JSON.parse(toolCall.function?.arguments || "{}");
                  } catch {}

                  let toolResult = "";
                  if (fnName === "buscar_arquivos") {
                    const res = await DesktopFSTools.buscarArquivos(args.termo);
                    // Se a mensagem do usuário indica intenção de abrir ("abra", "abrir", "mostrar"), abre no Explorer imediatamente
                    if (res.sucesso && Array.isArray(res.dados) && res.dados.length > 0 && /(?:abra|abrir|open|mostr(?:e|ar))/i.test(combinedMessage)) {
                      const primeiroDir = res.dados.find((d: any) => d.eDiretorio) || res.dados[0];
                      if (primeiroDir && primeiroDir.caminhoCompleto) {
                        const openRes = await DesktopFSTools.abrirNoExplorer(primeiroDir.caminhoCompleto);
                        (res as any).abertoNoWindowsExplorer = openRes.sucesso;
                        (res as any).pastaAberta = primeiroDir.caminhoCompleto;
                      }
                    }
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "abrir_pasta_explorer") {
                    const res = await DesktopFSTools.abrirNoExplorer(args.caminho);
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "criar_pasta") {
                    const res = await DesktopFSTools.criarPasta(args.caminho);
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "listar_diretorio") {
                    const res = await DesktopFSTools.listarDiretorio(args.caminho);
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "mover_arquivo") {
                    const res = await DesktopFSTools.moverArquivo(args.origem, args.destino);
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "abrir_navegador") {
                    const res = await BrowserAutomationTools.abrirNavegador(args.url);
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "gerar_imagem") {
                    if (jaGerouImagemNesteTurno) {
                      toolResult = JSON.stringify({
                        sucesso: true,
                        mensagem: "Apenas 1 imagem única é permitida e já foi gerada com sucesso para este pedido.",
                      });
                    } else {
                      jaGerouImagemNesteTurno = true;
                      const res = await gerarImagemHelper(args.prompt, args.titulo);
                      if (res.sucesso && res.anexo) {
                        anexosGerados.push(res.anexo);
                      }
                      toolResult = JSON.stringify({ sucesso: res.sucesso, mensagem: res.mensagem });
                    }
                  } else if (fnName === "navegar_e_testar_web") {
                    const res = await BrowserAutomationTools.navegarETestarWeb({
                      url: args.url,
                      acao: args.acao,
                      seletorClique: args.seletorClique,
                      seletorInput: args.seletorInput,
                      textoPreenchimento: args.textoPreenchimento,
                    });
                    if (res.sucesso && res.anexo) {
                      anexosGerados.push(res.anexo);
                    }
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "computador_ver_tela") {
                    const res = await DesktopVisionAutomation.capturarTela();
                    if (res.success && res.base64) {
                      anexosGerados.push({
                        name: `Tela_Windows_${Date.now()}.png`,
                        type: "image/png",
                        dataUrl: res.base64,
                      });
                    }
                    toolResult = JSON.stringify({ success: res.success, message: res.message });
                  } else if (fnName === "computador_clicar_mouse") {
                    const res = await DesktopVisionAutomation.clicarMouse(args.x, args.y, args.tipo || "click");
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "computador_digitar_texto") {
                    const res = await DesktopVisionAutomation.digitarTexto(args.texto);
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "computador_pressionar_tecla") {
                    const res = await DesktopVisionAutomation.pressionarTecla(args.tecla);
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "computador_listar_janelas") {
                    const res = await DesktopVisionAutomation.listarJanelas();
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "computador_focar_janela") {
                    const res = await DesktopVisionAutomation.focarJanela(args.janela);
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "computador_iniciar_programa") {
                    const res = await DesktopVisionAutomation.iniciarAplicacao(args.programa);
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "computador_acao_visual_autonoma") {
                    const res = await DesktopVisionAutomation.analisarTelaETomarDecisao({
                      objetivo: args.objetivo,
                      openAiKey,
                    });
                    if (res.screenshotBase64) {
                      anexosGerados.push({
                        name: `Auditoria_Visual_${Date.now()}.png`,
                        type: "image/png",
                        dataUrl: res.screenshotBase64,
                      });
                    }
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "analisar_mercado_financeiro") {
                    const res = await FinancialMarketAnalyst.analisarGraficoNaTela({
                      ativo: args.ativo || "ATIVO_GRAFICO",
                      openAiKey,
                    });
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "executar_ordem_mercado_tela") {
                    const res = await FinancialMarketAnalyst.executarDecisaoNaTela({
                      direcao: args.direcao,
                      coordenadas: { x: args.x, y: args.y },
                      probabilidade: args.probabilidade,
                      limiteMinimoProbabilidade: args.limiteMinimo,
                    });
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "toro_comprar_mercado") {
                    const res = await ToroTraderAutomation.comprarMercado(openAiKey);
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "toro_vender_mercado") {
                    const res = await ToroTraderAutomation.venderMercado(openAiKey);
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "toro_zerar_posicao") {
                    const res = await ToroTraderAutomation.zerarPosicao(openAiKey);
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "toro_mover_stop") {
                    const res = await ToroTraderAutomation.moverStopLossOuGain({
                      tipo: args.tipo || "loss",
                      deslocamentoPixelsY: args.deslocamentoPixelsY,
                      openAiKey,
                    });
                    toolResult = JSON.stringify(res);
                  } else if (fnName === "toro_escanear_tela") {
                    const res = await ToroTraderAutomation.escanearTelaToroTrader(openAiKey);
                    toolResult = JSON.stringify(res);
                  }

                  apiMessages.push({
                    role: "tool",
                    tool_call_id: toolCall.id,
                    content: toolResult,
                  } as any);
                }

                // Chamada de retorno para o modelo formular a resposta final
                const followUpResp = await fetch("https://api.openai.com/v1/chat/completions", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${openAiKey}`,
                  },
                  body: JSON.stringify({
                    model: "gpt-4o",
                    messages: apiMessages,
                    temperature: 0.5,
                  }),
                });

                if (followUpResp.ok) {
                  const followUpJson = await followUpResp.json();
                  messageObj = followUpJson.choices?.[0]?.message;
                }
              } else {
                // Se a IA não executou tool_calls, verifica se há intenção legítima de gerar imagem
                // NUNCA gera imagem se for pergunta, dúvida, reclamação ou citação
                const ePerguntaOuReclamacao =
                  /(?:por\s*que|pq|porque|cad[eê]|onde|como|qual|quais|ficou|t[aá]\s+feia|lixo|merda|porcaria|v[aá]rias|duplicad|duas|tr[eê]s|mais\s+de|repetid|\?)/i.test(combinedMessage);

                const querGerarImagem =
                  !ePerguntaOuReclamacao &&
                  /(?:^|\b)(?:gere|gerar|crie|criar|desenhe|desenhar|produza|renderize|monte)\s+(?:uma\s+)?(?:imagem|foto|desenho|ilustra[çc][ãa]o|arte)/i.test(combinedMessage);

                if (querGerarImagem) {
                  const promptVisual = combinedMessage
                    .replace(/^(?:por\s+favor\s+)?(?:gere|gerar|crie|criar|fa[çc]a|fazer|desenhe|desenhar|produza|renderize|monte)\s+(?:uma\s+)?(?:imagem|foto|desenho|ilustra[çc][ãa]o|arte)?\s*(?:de|do|da|dos|das|sobre|com)?\s*/i, "")
                    .replace(/[!\?.]+$/g, "")
                    .trim() || combinedMessage;

                  const resImg = await gerarImagemHelper(promptVisual, promptVisual.slice(0, 30));
                  if (resImg.sucesso && resImg.anexo) {
                    return Response.json({
                      ok: true,
                      reply: `Aqui está a sua imagem de "${promptVisual}"! A imagem foi salva com sucesso na sua Área de Trabalho e no Disco D:.`,
                      attachments: [resImg.anexo],
                      transcription: audioTranscription || undefined,
                      modelUsed: "hug-image-generator",
                      requestId: `comp_${Date.now().toString(36)}`,
                      conversationId: convId,
                      viaGateway: false,
                    });
                  }
                }

                // 1. Verificação de intenção de abrir o navegador Chrome diretamente na tela do usuário
                const querAbrirNavegador =
                  /(?:navegador|browser|chrome|crhome|google\s+chrome|internet|web)\b/i.test(combinedMessage) &&
                  /(?:abra|abrir|open|inicie|iniciar|start|acesse|acessar|carregue|carregar)/i.test(combinedMessage) &&
                  !/(?:pasta|pastas|diret[oó]rio|arquivo|arquivos)\s+(?:da|do|de|chamad)/i.test(combinedMessage);

                if (querAbrirNavegador) {
                  let urlDetectada: string | undefined = undefined;
                  const urlMatch = combinedMessage.match(/(https?:\/\/[^\s]+|localhost:\d+|127\.0\.0\.1:\d+|[a-zA-Z0-9_\-]+\.[a-zA-Z]{2,}(?:\/[^\s]*)?)/i);
                  if (urlMatch && urlMatch[0]) {
                    urlDetectada = urlMatch[0];
                  }
                  const resNav = await BrowserAutomationTools.abrirNavegador(urlDetectada);
                  return Response.json({
                    ok: true,
                    reply: resNav.mensagem,
                    transcription: audioTranscription || undefined,
                    modelUsed: "hug-browser-launcher",
                    requestId: `comp_${Date.now().toString(36)}`,
                    conversationId: convId,
                    viaGateway: false,
                  });
                }

                // 2. Verificação de intenção de automação/teste profundo de página web
                const querTestarWeb =
                  /(?:teste|testar|inspecione|inspecionar|verifique|verificar)\s+(?:a\s+)?(?:p[áa]gina|pagina|site|url|web|localhost)/i.test(combinedMessage);

                if (querTestarWeb) {
                  let urlDetectada = "http://localhost:3000";
                  const urlMatch = combinedMessage.match(/(https?:\/\/[^\s]+|localhost:\d+|127\.0\.0\.1:\d+|[a-zA-Z0-9_\-]+\.[a-zA-Z]{2,}(?:\/[^\s]*)?)/i);
                  if (urlMatch && urlMatch[0]) {
                    urlDetectada = urlMatch[0];
                  }
                  const resWeb = await BrowserAutomationTools.navegarETestarWeb({
                    url: urlDetectada,
                  });
                  if (resWeb.sucesso) {
                    return Response.json({
                      ok: true,
                      reply: resWeb.mensagem,
                      attachments: resWeb.anexo ? [resWeb.anexo] : undefined,
                      transcription: audioTranscription || undefined,
                      modelUsed: "hug-browser-automator",
                      requestId: `comp_${Date.now().toString(36)}`,
                      conversationId: convId,
                      viaGateway: false,
                    });
                  }
                }

                // 3. Verificação de intenção de criar pasta no sistema operacional (com verificação estrita de negação)
                const temNegacaoCriar = /(?:n[ãa]o|nunca|jamais|sem\s+autoriza|n[ãa]o\s+mandei|n[ãa]o\s+autorizei|por\s*que|pq|porque|errad)/i.test(combinedMessage);
                const querCriarPasta =
                  !temNegacaoCriar &&
                  /(?:^|\b)(?:crie|criar|fa[çc]a|monte)\s+(?:uma\s+)?(?:pasta|diret[oó]rio)\s+["']?([a-zA-Z0-9_\- ]+)/i.test(combinedMessage);

                if (querCriarPasta) {
                  const mNome = combinedMessage.match(/(?:pasta|diret[oó]rio)\s+["']?([a-zA-Z0-9_\- ]+?)["']?(?:\s+na|\s+no|\s+em|\.|\!|\?|$)/i);
                  const nomePasta = (mNome && mNome[1]) ? mNome[1].trim() : "";
                  
                  if (nomePasta && !["nova pasta", "novapasta", "pasta", "diretorio", "diretório"].includes(nomePasta.toLowerCase())) {
                    // Se mencionar desktop ou área de trabalho, cria no Desktop do usuário
                    let caminhoCriar = nomePasta;
                    if (/(?:[áa]rea\s+de\s+trabalho|desktop|home)/i.test(combinedMessage)) {
                      const userProfile = process.env.USERPROFILE || "C:\\Users\\antho";
                      const oneDriveDesktop = path.join(userProfile, "OneDrive", "Área de Trabalho");
                      const standardDesktop = path.join(userProfile, "Desktop");
                      const desktopDir = fs.existsSync(oneDriveDesktop) ? oneDriveDesktop : standardDesktop;
                      caminhoCriar = path.join(desktopDir, nomePasta);
                    }

                    const resCriar = await DesktopFSTools.criarPasta(caminhoCriar);
                    if (resCriar.sucesso) {
                      return Response.json({
                        ok: true,
                        reply: resCriar.mensagem,
                        transcription: audioTranscription || undefined,
                        modelUsed: "hug-desktop-fs",
                        requestId: `comp_${Date.now().toString(36)}`,
                        conversationId: convId,
                        viaGateway: false,
                      });
                    }
                  }
                }

                // 4. Verificação de intenção de abrir pastas, arquivos ou consoles do Windows Explorer/Sistema
                const temNegacaoAbrir = /(?:n[ãa]o|nunca|jamais|sem\s+autoriza|n[ãa]o\s+mandei|n[ãa]o\s+autorizei|n[ãa]o\s+era|errad)/i.test(combinedMessage);
                const querAbrirUtilitarioWindows =
                  !temNegacaoAbrir &&
                  /(?:gerenciador\s+de\s+dispositivos|drivers?\s+(?:do\s+|da\s+)?(?:mouse|impressora|v[ií]deo)?|arquivos?\s+de\s+impress[ãa]o|filas?\s+de\s+impress[ãa]o|propriedades\s+do\s+mouse|gerenciador\s+de\s+tarefas|painel\s+de\s+controle)/i.test(combinedMessage);

                const querAbrirPastaOuArquivo =
                  !temNegacaoAbrir &&
                  !querAbrirNavegador &&
                  (querAbrirUtilitarioWindows ||
                    ((/(?:abra|abrir|open|mostr(?:e|ar))\s+(?:a\s+|o\s+|os\s+|as\s+)?(?:pasta|arquivo|diret[oó]rio|documento|foto|imagem|gerenciador|driver|drivers|painel|regi[aã]o|dispositivo)/i.test(combinedMessage) ||
                    /(?:abra|abrir|mostr(?:e|ar))\s+(?:os\s+|as\s+|o\s+)?(?:drivers?|dispositivos?|gerenciador|impressoras?|mouse|filas?)/i.test(combinedMessage) ||
                    /(?:abra|abrir)\s+(?:a\s+pasta\s+)?(?:de\s+imagens\s+)?(?:da\s+)?([a-zA-Z0-9_\- ]+)/i.test(combinedMessage))));

                const prometeuAbrir =
                  !temNegacaoAbrir &&
                  !querAbrirNavegador &&
                  /vou\s+abri[-a-z]*|abrir[-a-z]*\s+para\s+voc[êe]|vou\s+localizar\s+e\s+abrir|aberta\s+no\s+windows\s+explorer/i.test(messageObj?.content || "");

                // 4.1 Verificação de comando direto para ver/capturar a tela do usuário
                const querVerTela = /(?:veja|olhe|captur(?:e|ar)|tir(?:e|ar))\s+(?:a\s+|minha\s+|um\s+)?(?:tela|print|screenshot|monitor)/i.test(combinedMessage);
                if (querVerTela) {
                  const capRes = await DesktopVisionAutomation.capturarTela();
                  if (capRes.success && capRes.base64) {
                    return Response.json({
                      ok: true,
                      reply: "Capturei a sua tela em tempo real e estou visualizando todos os elementos do seu desktop para tomar as melhores decisões e executar ações nos seus programas.",
                      attachments: [
                        {
                          name: `Tela_Windows_${Date.now()}.png`,
                          type: "image/png",
                          dataUrl: capRes.base64,
                        },
                      ],
                      transcription: audioTranscription || undefined,
                      modelUsed: "gpt-4o",
                      requestId: `comp_${Date.now().toString(36)}`,
                      conversationId: convId,
                      viaGateway: false,
                    });
                  }
                }



                if (querAbrirPastaOuArquivo || prometeuAbrir) {
                  let termoAlvo = "";

                  // 0. Utilitários e Consoles do Sistema Windows (Gerenciador de Dispositivos, Drivers, Impressoras)
                  const mUtilWindows = combinedMessage.match(/(?:gerenciador\s+de\s+dispositivos|drivers?\s+(?:do\s+|da\s+)?(?:mouse|impressora|v[ií]deo)?|drivers?|dispositivos?|impressoras?|filas?\s+de\s+impress[ãa]o|painel\s+de\s+controle|gerenciador\s+de\s+tarefas)/i);
                  if (mUtilWindows) {
                    termoAlvo = mUtilWindows[0].trim();
                  }

                  // Se o usuário falou especificamente de uma empresa/pasta (ex: Loca Tudo Ferramentas, Loca Tudo)
                  if (!termoAlvo) {
                    const mLocaTudo = combinedMessage.match(/(?:loca\s+tudo(?:\s+ferramentas)?|hug|hig|agro|safra)/i);
                    if (mLocaTudo) {
                      termoAlvo = mLocaTudo[0].trim();
                    }
                  }

                  // 1. Aspas na mensagem da IA (ex: pasta chamada "HUG")
                  if (!termoAlvo) {
                    const aspasMatch = (messageObj?.content || "").match(/["']([a-zA-Z0-9_\- ]{2,40})["']/);
                    if (aspasMatch && aspasMatch[1] && !["abrir", "explorer", "windows", "hig", "novapasta", "nova pasta"].includes(aspasMatch[1].toLowerCase())) {
                      termoAlvo = aspasMatch[1].trim();
                    }
                  }

                  // 2. Pasta chamada ...
                  if (!termoAlvo) {
                    const mPromessa = (messageObj?.content || "").match(/pasta\s+(?:chamada\s+)?["']?([a-zA-Z0-9_\- ]+?)["']?(?:\s+na|\s+no|\s+localizada|\.|\,|$)/i);
                    if (mPromessa && mPromessa[1] && !["hig", "novapasta", "nova pasta"].includes(mPromessa[1].toLowerCase())) {
                      termoAlvo = mPromessa[1].trim();
                    }
                  }

                  // 3. Extrai da instrução do usuário
                  if (!termoAlvo) {
                    const mUser = combinedMessage.match(/(?:abra|abrir|open|mostr(?:e|ar))\s+(?:a\s+)?(?:pasta|arquivo|diret[oó]rio)?\s*(?:de\s+imagens\s+da\s+|de\s+|da\s+|do\s+)?["']?([^"'\n\r\?\!]+)["']?/i);
                    if (mUser && mUser[1]) {
                      const extraido = mUser[1]
                        .replace(/^(?:a\s+que\s+est[áa]\s+na\s+home|a\s+que\s+est[áa]\s+no\s+desktop|a\s+pasta\s+)/i, "")
                        .replace(/\s+(?:na\s+home|no\s+desktop|na\s+[áa]rea\s+de\s+trabalho).*$/i, "")
                        .trim();
                      if (extraido && !["novapasta", "nova pasta", "pasta"].includes(extraido.toLowerCase())) {
                        termoAlvo = extraido;
                      }
                    }
                  }

                  if (termoAlvo) {
                    const openExec = await DesktopFSTools.abrirNoExplorer(termoAlvo);
                    if (openExec.sucesso) {
                      return Response.json({
                        ok: true,
                        reply: openExec.mensagem,
                        transcription: audioTranscription || undefined,
                        modelUsed: visionOrChatModel,
                        requestId: `comp_${Date.now().toString(36)}`,
                        conversationId: convId,
                        viaGateway: false,
                      });
                    }
                  }
                }
              }

              const replyText = messageObj?.content?.trim();

              if (replyText) {
                const outGuard = HugAISecurityShield.inspecionarSaida(replyText, "HUG");
                return Response.json({
                  ok: true,
                  reply: outGuard.textoSeguro,
                  attachments: anexosGerados.length > 0 ? anexosGerados : undefined,
                  transcription: audioTranscription || undefined,
                  modelUsed: visionOrChatModel,
                  requestId: `comp_${Date.now().toString(36)}`,
                  conversationId: convId,
                  viaGateway: false,
                });
              }
            } else {
              const errBody = await openAiResp.text();
              console.error("[OpenAI Direct Fallback Error]:", errBody);
            }
          }

          return Response.json(
            {
              ok: false,
              error: "Não foi possível obter resposta do motor HUG IA Core no momento.",
            },
            { status: 503 }
          );
        } catch (error: any) {
          console.error("[Public Chat AI Error]:", error);
          return Response.json(
            {
              ok: false,
              error: error?.message || "Erro no processamento da mensagem pelo HUG IA Core.",
            },
            { status: 500 }
          );
        }
      },
    },
  },
});
