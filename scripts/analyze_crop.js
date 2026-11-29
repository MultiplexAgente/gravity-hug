import fs from "node:fs";

let key = process.env.OPENAI_API_KEY;
if (!key && fs.existsSync(".env")) {
  const envText = fs.readFileSync(".env", "utf8");
  const match = envText.match(/OPENAI_API_KEY=(.+)/);
  if (match) key = match[1].trim();
}

const userImgPath = "C:/Users/antho/.gemini/antigravity/brain/099b8213-bdd3-494a-b7d0-e1a02663d756/.user_uploaded/media_1795925647939_f557fb7b.jpg";
const imgBase64 = fs.readFileSync(userImgPath).toString("base64");

const prompt = `
Analise a imagem da tela do ProfitChart / Toro Trader onde há uma operação aberta em WINZ26.
Identifique:
1. Posição aberta:
   - Direção (Comprado ou Vendido)
   - Contratos
   - Preço de entrada (ex: 174.610)
   - Resultado atual (+20,00 pts)
2. Linha e Alça do Stop Gain:
   - Texto exato (ex: "Venda 1 | 200,00 pts")
   - Preço na escala direita (ex: 174.790)
   - Posição relativa aproximada (X %, Y %) dentro da imagem
3. Linha e Alça do Stop Loss:
   - Texto exato (ex: "Venda Stop 1 | -200,00 pts")
   - Preço na escala direita (ex: 174.390)
   - Posição relativa aproximada (X %, Y %) dentro da imagem
4. Indicadores e Bandas VWAP:
   - Teto da banda VWAP superior (linha vermelha superior)
   - Linha média da VWAP
   - Comportamento do candle
5. Ação Recomendada de Gerenciamento de Risco:
   - Mover Stop Loss para Breakeven (0 a 0 no 174.610) para proteger o ganho?
   - Mover Stop Gain para esticar o alvo até o topo da VWAP Band (175.177)?

Responda em JSON puro:
{
  "posicao": {
    "status": "Comprado 1",
    "precoEntrada": "174.610",
    "resultadoAtual": "+20,00 pts"
  },
  "stopGainAtual": {
    "preco": "174.790",
    "pontos": "200,00 pts",
    "percentualX": number,
    "percentualY": number
  },
  "stopLossAtual": {
    "preco": "174.390",
    "pontos": "-200,00 pts",
    "percentualX": number,
    "percentualY": number
  },
  "alvoProjetado": {
    "preco": "175.177",
    "justificativa": "Topo da banda VWAP Band superior",
    "percentualY": number
  },
  "breakeven": {
    "preco": "174.610",
    "percentualY": number
  },
  "planoOperacional": "string"
}
`;

async function run() {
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
            { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imgBase64}`, detail: "high" } },
          ],
        },
      ],
      temperature: 0.1,
    }),
  });

  const data = await resp.json();
  console.log(data.choices[0].message.content);
}

run();
