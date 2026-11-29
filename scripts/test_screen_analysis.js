import fs from "node:fs";

let key = process.env.OPENAI_API_KEY;
if (!key && fs.existsSync(".env")) {
  const envText = fs.readFileSync(".env", "utf8");
  const match = envText.match(/OPENAI_API_KEY=(.+)/);
  if (match) key = match[1].trim();
}
if (!key) {
  console.log("No OpenAI key in env");
  process.exit(1);
}

const imgBase64 = fs.readFileSync("data/toro_now.png").toString("base64");

const prompt = `
Você é o motor de visão computacional de precisão cirúrgica para Toro Trader (ProfitChart) na resolução 1280x720.
Analise a imagem da tela com máxima precisão.

Localize os seguintes elementos:
1. Posição aberta:
   - Se está "Comprado" ou "Vendido" ou "Zerado"
   - Quantidade de contratos (ex: 1)
   - Preço de entrada
   - Resultado em pontos atual (ex: +20,00 pts)
   - Coordenadas (X, Y) da caixa ou linha de posição
2. Ordem de Gain (Take Profit):
   - Linha horizontal de Venda 1 (se comprado) ou Compra 1 (se vendido)
   - Texto de pontos (ex: 200,00 pts)
   - Coordenadas exatas (X, Y) do centro da caixinha verde ou da alça de arrasto da ordem no gráfico
3. Ordem de Stop Loss:
   - Linha horizontal de Venda Stop 1 ou Compra Stop 1
   - Texto de pontos (ex: -200,00 pts)
   - Coordenadas exatas (X, Y) do centro da caixinha vermelha ou da alça de arrasto da ordem no gráfico
4. Coordenadas do novo Alvo de Gain recomendado (para onde arrastar o Gain, caso precise):
   - Coordenadas (DestinoX, DestinoY)
5. Coordenadas do novo Stop Loss recomendado (para proteger ganho / Breakeven, caso precise):
   - Coordenadas (DestinoX, DestinoY)

Responda em JSON puro:
{
  "posicaoAberta": true,
  "statusPosicao": "comprado",
  "quantidadeContratos": 1,
  "precoEntrada": "174.610",
  "pontosAtuais": "+20,00",
  "linhaPosicao": { "x": 600, "y": 300 },
  "stopGain": {
    "visivel": true,
    "x": 650,
    "y": 240,
    "valorTexto": "200,00 pts",
    "preco": "174.790"
  },
  "stopLoss": {
    "visivel": true,
    "x": 650,
    "y": 350,
    "valorTexto": "-200,00 pts",
    "preco": "174.390"
  },
  "recomendacao": {
    "moverStopLoss": true,
    "novoStopLoss": { "x": 650, "y": 300, "preco": "174.610 (0 a 0 / Breakeven)" },
    "moverStopGain": false,
    "novoStopGain": { "x": 650, "y": 210, "preco": "175.100" }
  },
  "resumo": "Explicação técnica"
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
            { type: "image_url", image_url: { url: `data:image/png;base64,${imgBase64}`, detail: "high" } },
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
