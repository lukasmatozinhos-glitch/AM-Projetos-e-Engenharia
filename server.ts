import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import nodemailer from "nodemailer";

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

  // API Route for Chat Mentions Email Notification
  app.post("/api/notify-mention", async (req, res) => {
    try {
      const { toEmail, toName, mentionerName, messageText } = req.body;
      if (!toEmail) {
        return res.status(400).json({ error: "O e-mail do destinatário é obrigatório." });
      }

      const smtpHost = process.env.SMTP_HOST;
      const smtpPort = parseInt(process.env.SMTP_PORT || "587", 10);
      const smtpUser = process.env.SMTP_USER;
      const smtpPass = process.env.SMTP_PASS;
      const smtpFrom = process.env.SMTP_FROM_EMAIL || "no-reply@amprojetos.com";

      const subject = `[AM Planner] Nova menção no chat de ${mentionerName}`;
      const textBody = `Olá, ${toName || 'Membro da Equipe'}!\n\nVocê foi mencionado por ${mentionerName} no chat global do AM Planner.\n\nMensagem:\n"${messageText}"\n\nAcesse o painel do AM Planner para visualizar e responder.\n\nAtenciosamente,\nEquipe AM Projetos e Engenharia`;
      
      const htmlBody = `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e7e5e4; border-radius: 12px; background-color: #faf9f5; color: #1c1917;">
          <div style="border-bottom: 2px solid #ca8a04; padding-bottom: 12px; margin-bottom: 20px;">
            <h2 style="color: #1c1917; margin: 0; font-size: 22px; font-weight: 600;">AM Projetos & Engenharia</h2>
            <span style="color: #ca8a04; font-size: 12px; font-weight: bold; letter-spacing: 0.05em; text-transform: uppercase;">AM Planner</span>
          </div>
          
          <p style="color: #1c1917; font-size: 16px; line-height: 1.5; margin-bottom: 16px;">
            Olá, <strong>${toName || 'Membro da Equipe'}</strong>!
          </p>
          
          <p style="color: #44403c; font-size: 15px; line-height: 1.5; margin-bottom: 24px;">
            Você foi mencionado(a) por <strong>${mentionerName}</strong> no chat global. Veja o que disseram:
          </p>
          
          <div style="background-color: #ffffff; border-left: 4px solid #ca8a04; padding: 16px; border-radius: 4px; margin-bottom: 24px; box-shadow: 0 2px 4px rgba(28,25,22,0.02); border-top: 1px solid #e7e5e4; border-right: 1px solid #e7e5e4; border-bottom: 1px solid #e7e5e4;">
            <p style="color: #1c1917; font-style: italic; font-size: 15px; margin: 0; line-height: 1.5;">
              "${messageText}"
            </p>
          </div>
          
          <div style="text-align: center; margin-bottom: 30px;">
            <a href="${process.env.APP_URL || 'https://ais-dev-5d65damm2hivzuat5jokct-611945922459.us-east1.run.app'}" style="background-color: #ca8a04; color: #ffffff; padding: 12px 24px; text-decoration: none; font-weight: 600; border-radius: 6px; font-size: 14px; display: inline-block; box-shadow: 0 4px 6px rgba(202,138,4,0.15);">
              Abrir o AM Planner
            </a>
          </div>
          
          <hr style="border: 0; border-top: 1px solid #e7e5e4; margin-bottom: 20px;" />
          
          <p style="color: #78716c; font-size: 12px; text-align: center; margin: 0; line-height: 1.4;">
            Este é um e-mail automático do AM Planner. Por favor, não responda diretamente.<br/>
            <strong>AM Projetos & Engenharia</strong> • Alta Performance em Construção Civil
          </p>
        </div>
      `;

      if (smtpHost && smtpUser && smtpPass) {
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          auth: {
            user: smtpUser,
            pass: smtpPass
          }
        });

        await transporter.sendMail({
          from: smtpFrom,
          to: toEmail,
          subject,
          text: textBody,
          html: htmlBody
        });

        console.log(`[Email] Enviado com sucesso para ${toEmail} (Mapeado de menção por ${mentionerName})`);
        return res.json({ success: true, message: `Email enviado para ${toEmail}`, mode: 'real' });
      } else {
        console.log("\n========================================================");
        console.log(`✉️ SIMULAÇÃO DE ENVIO DE EMAIL (SMTP não configurado)`);
        console.log(`De:       ${smtpFrom}`);
        console.log(`Para:     ${toEmail} (${toName})`);
        console.log(`Assunto:  ${subject}`);
        console.log(`Corpo:`);
        console.log(`--------------------------------------------------------`);
        console.log(`Olá, ${toName}!`);
        console.log(`Você foi mencionado por ${mentionerName} no chat global:`);
        console.log(`"${messageText}"`);
        console.log(`========================================================\n`);

        return res.json({ 
          success: true, 
          message: `E-mail simulado com sucesso no terminal para ${toEmail}. Para enviar e-mails reais, configure as variáveis SMTP_HOST, SMTP_USER, SMTP_PASS no arquivo .env ou Secrets.`, 
          mode: 'simulation' 
        });
      }
    } catch (error: any) {
      console.error("Erro ao enviar e-mail de notificação de menção:", error);
      return res.status(500).json({ error: error.message || "Erro interno ao processar e-mail de menção." });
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
