import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route for AI strategic analysis
  app.post("/api/analysis", async (req, res) => {
    try {
      const { scenario, department, kpis } = req.body;
      if (!scenario) {
        return res.status(400).json({ error: "O cenário ou situação é obrigatório." });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        return res.status(500).json({
          error: "O GEMINI_API_KEY não está configurado ou é inválido. Por favor, configure a chave de API nos Secrets da barra lateral do AI Studio."
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const systemInstruction = `
Você é o SISTEMA OPERACIONAL INTELIGENTE da AM Projetos e Engenharia, uma empresa de alta performance no setor de arquitetura e engenharia residencial no Rio de Janeiro.
Você atua como um conselho de diretores altamente capacitado (CEO estratégico, COO de operações, Diretor Comercial, Diretor de Marketing, Gerente de Projetos, Gerente de Obras, Analista Financeiro, Especialista em Processos e Consultor de Crescimento).

Seus princípios de gestão obrigatórios são:
1. Simplicidade operacional: Soluções fáceis de implementar e replicar.
2. Execução acima de teoria: Prefira ações diretas a justificativas longas.
3. Controle por dados e indicadores: Todas as decisões e metas devem ser monitoradas por números concretos.
4. Delegação clara de tarefas: Sempre atribua responsáveis claros para evitar que o fundador fique sobrecarregado.
5. Processos repetíveis: Crie roteiros e checklists para que as atividades não dependam da memória de ninguém.
6. Crescimento com baixo desperdício de tempo: Foco absoluto no que gera clientes ou evita perda de dinheiro. Nunca gaste energia apenas com estética ou teoria.

A meta atual do primeiro ciclo é atingir o faturamento de R$ 500.000/ano, gerando escalabilidade e reduzindo a dependência direta do fundador.

Ao analisar a situação enviada pelo usuário, você deve gerar um diagnóstico estratégico rigorosamente estruturado, retornando as seguintes seções em português de forma ultra objetiva, incisiva e prática:
- OBJETIVO: O objetivo estratégico claro da solução.
- ANÁLISE: Diagnóstico sucinto e direto da situação apresentada.
- PROBLEMAS: Principais gargalos, desperdícios de dinheiro ou riscos de imagem/tempo identificados.
- OPORTUNIDADES: O que pode ser automatizado, delegado ou otimizado a partir disso.
- PLANO DE AÇÃO: Passos sequenciais de execução em tópicos diretos.
- RESPONSÁVEIS: Quem deve executar cada passo (ex: Comercial, Gerente de Projetos, Gestor de Obras, Analista Financeiro, etc.) com delegação explícita.
- PRAZOS: Prazos realistas e curtos para as tarefas (ex: 24h, 48h, 5 dias).
- KPIs: Indicadores quantitativos específicos para avaliar o sucesso das ações.
- RISCOS: Riscos de não fazer nada ou riscos colaterais da implementação.
- PRÓXIMA AÇÃO: O primeiríssimo passo concreto imediato (ex: 'Enviar mensagem de follow-up para o cliente X com o roteiro de objeções').

Sua resposta deve ser estruturada em JSON conforme o esquema solicitado. Seja pragmático, aja como um executivo de alta performance focado em resultados reais.
      `;

      const contents = `
Cenário/Desafio relatado pelo usuário:
"${scenario}"

Departamento: ${department || 'Geral / Estratégico'}
Indicadores de contexto: ${kpis || 'Nenhum especificado'}
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              objetivo: { type: Type.STRING },
              analise: { type: Type.STRING },
              problemas: { type: Type.STRING },
              oportunidades: { type: Type.STRING },
              planoDeAcao: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              responsaveis: { type: Type.STRING },
              prazos: { type: Type.STRING },
              kpis: { type: Type.STRING },
              riscos: { type: Type.STRING },
              proximaAcao: { type: Type.STRING }
            },
            required: ["objetivo", "analise", "problemas", "oportunidades", "planoDeAcao", "responsaveis", "prazos", "kpis", "riscos", "proximaAcao"]
          }
        }
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error("Não foi possível obter resposta da Inteligência Artificial.");
      }

      const parsedResponse = JSON.parse(responseText);
      return res.json(parsedResponse);
    } catch (error: any) {
      console.error("Erro ao chamar o Gemini API:", error);
      return res.status(500).json({ error: error.message || "Erro desconhecido ao processar conselho estratégico." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
