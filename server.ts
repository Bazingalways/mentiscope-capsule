import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { execFile } from "child_process";
import { QUESTIONS_DATA } from "./src/config/questionsData";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Proxy all API modules requests to the Python backend on port 8000
app.all("/api/modules/*", async (req, res) => {
  const targetUrl = `http://127.0.0.1:8000${req.originalUrl}`;
  try {
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(req.headers)) {
      if (typeof value === "string") {
        headers[key] = value;
      }
    }
    delete headers["host"];
    delete headers["expect"];
    delete headers["content-length"];

    let proxyBody = req.body;
    if (req.method !== "GET" && req.method !== "HEAD" && req.body) {
      proxyBody = { ...req.body };
      if (proxyBody.sessionId) {
        proxyBody.session_id = proxyBody.sessionId;
        delete proxyBody.sessionId;
      }
      if (proxyBody.answerPayload) {
        proxyBody.question_id = proxyBody.answerPayload.questionId;
        proxyBody.answer = proxyBody.answerPayload.answer;
        proxyBody.duration_ms = proxyBody.answerPayload.durationMs || 0;
        delete proxyBody.answerPayload;
      }
    }

    console.log("[PROXY] Forwarding to", targetUrl, "Body:", JSON.stringify(proxyBody));

    const response = await fetch(targetUrl, {
      method: req.method,
      headers: headers,
      body: req.method !== "GET" && req.method !== "HEAD" ? JSON.stringify(proxyBody) : undefined,
    });

    const data = await response.json();
    res.status(response.status).json(data);
  } catch (error: any) {
    console.error("Proxy error forwarding to Python backend:", error);
    res.status(500).json({ error: "Failed to connect to backend", details: error.message });
  }
});

// Initialize server-side Gemini client with recommended telemetry agent
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    console.warn("GEMINI_API_KEY is not defined or is placeholder. Using mock analyzer fallback.");
    return null;
  }
  return new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
};

// POST api/gemini/analyze to provide premium AI-powered cognitive coaching recommendations
app.post("/api/gemini/analyze", async (req, res) => {
  try {
    const { report } = req.body;
    if (!report) {
      return res.status(400).json({ error: "Missing report payload" });
    }

    const ai = getGeminiClient();
    if (!ai) {
      // Graceful local fallback if API key is not configured yet
      return res.json({
        insights: {
          strengths: report.strengths || ["Attention Control", "Linguistic Logic"],
          weaknesses: report.weaknesses || ["Working Memory"],
          recommendations: [
            "[Demo Mock] Practice dual n-back exercises daily for 10 minutes.",
            "[Demo Mock] Organize task structures visually before solving complex matrices.",
            "[Demo Mock] Use the Stroop task as an attention-focus warm-up game.",
            "[Demo Mock] Maintain a clean structural environment to offload working memory."
          ]
        }
      });
    }

    const promptText = `
      You are an expert neuropsychologist and cognitive assessment interpreter. 
      Analyze the following student's cognitive score results and generate a premium evaluation.
      
      Student Name: ${report.studentName}
      Age: ${report.studentAge}
      Gender: ${report.studentGender}
      
      Module Scores (percentage 0-100 where higher is superior cognitive capability):
      ${JSON.stringify(report.moduleScores, null, 2)}
      
      Requirements:
      1. strengths: Pick the top 2-3 modules where they excelled and provide high-level professional commentary explaining why they represent high cognitive assets.
      2. weaknesses: Pick the 1-2 modules with the lowest scores and explain the clinical or educational challenge this might represent.
      3. recommendations: Generate exactly 4 precise, scientifically-grounded, actionable coaching items, brain training games, or study techniques tailored directly to their profile.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: promptText,
      config: {
        systemInstruction: "You are a professional educational psychologist specialized in quantitative cognitive evaluation. Deliver concise, supportive, and precise diagnostics.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            strengths: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "2 to 3 professional cognitive assets."
            },
            weaknesses: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "1 to 2 cognitive categories representing potential friction points."
            },
            recommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Exactly 4 high-value psychological coaching recommendation sentences."
            }
          },
          required: ["strengths", "weaknesses", "recommendations"]
        }
      }
    });

    const jsonStr = response.text ? response.text.trim() : "";
    if (jsonStr) {
      const parsedInsights = JSON.parse(jsonStr);
      return res.json({ insights: parsedInsights });
    } else {
      throw new Error("Empty text response received from Gemini.");
    }
  } catch (error: any) {
    console.error("Gemini analysis api error:", error);
    res.status(500).json({ error: "Failed to perform cognitive analysis", details: error.message });
  }
});

// API health endpoint
app.get("/api/health", (req, res) => {
  res.json({ status: "healthy", timestamp: new Date().toISOString() });
});

// Assessment endpoints
const sessionQuestions = new Map<string, any>();

app.post("/api/modules/:id/start", (req, res) => {
  const { id } = req.params;
  const { sessionId } = req.body;
  
  if (id === "gf") {
    execFile("python", [path.join(process.cwd(), "backend", "gf_engine", "bridge.py")], (error, stdout, stderr) => {
      if (error) {
        console.error("Python bridge error:", stderr);
        return res.status(500).json({ status: "error", error: stderr });
      }
      try {
        const result = JSON.parse(stdout);
        sessionQuestions.set(sessionId, { type: "gf", ...result });
        res.json({ status: "success", totalQuestions: result.questions.length, questions: result.questions, seed: result.seed });
      } catch(e) {
        res.status(500).json({ status: "error", error: "Failed to parse bridge output" });
      }
    });
  } else {
    const questions = QUESTIONS_DATA[id] || [];
    sessionQuestions.set(sessionId, { type: "static", questions });
    res.json({ status: "success", totalQuestions: questions.length, questions });
  }
});

app.post("/api/modules/:id/answer", (req, res) => {
  const { id } = req.params;
  const { sessionId, answerPayload } = req.body;
  
  const sessionData = sessionQuestions.get(sessionId) as any;
  const questions = sessionData?.questions || [];
  const question = questions.find((q: any) => q.id === answerPayload.questionId);
  
  const isCorrect = question 
    ? question.correctAnswer?.toLowerCase().trim() === answerPayload.answer.toLowerCase().trim()
    : false;
    
  let feedbackStr = isCorrect ? "Correct answer!" : `Incorrect. The correct answer was: ${question?.correctAnswer}`;
  
  if (!isCorrect && question && question.svgOptions) {
    const idx = question.svgOptions.findIndex((opt: any) => opt.id === question.correctAnswer);
    if (idx !== -1) {
      const optionLetter = String.fromCharCode(65 + idx); // 0 -> A, 1 -> B, etc.
      feedbackStr = `Incorrect. The correct answer was Option ${optionLetter}`;
    }
  }
    
  res.json({ 
    status: "success", 
    isCorrect, 
    feedback: feedbackStr 
  });
});

app.post("/api/modules/:id/finish", (req, res) => {
  const { id } = req.params;
  const { sessionId, answers, seed: clientSeed } = req.body;
  
  const sessionData = sessionQuestions.get(sessionId) as any;
  const questions = sessionData?.questions || [];
  
  if (id === "gf") {
    const seed = clientSeed !== undefined ? clientSeed : sessionData?.seed;
    if (seed === undefined) {
      return res.status(500).json({ status: "error", error: "Session seed not found", scorePercentage: 0 });
    }
    
    const child = execFile("python", [path.join(process.cwd(), "backend", "gf_engine", "bridge.py"), "--evaluate", seed.toString()], (error, stdout, stderr) => {
      if (error) {
        console.error("Python bridge evaluate error:", stderr);
        return res.status(500).json({ status: "error", error: stderr });
      }
      try {
        const evalResult = JSON.parse(stdout);
        if (evalResult.status === "error") {
          return res.status(500).json(evalResult);
        }
        const scorePercentage = Math.round(evalResult.score?.normalized_score || 0);
        res.json({ 
          status: "success", 
          scorePercentage,
          metrics: {
            score: evalResult.score,
            analytics: evalResult.analytics
          }
        });
      } catch(e) {
        console.error("Parse error evaluating bridge.py output:", e);
        res.status(500).json({ status: "error", error: "Failed to parse evaluation output" });
      }
    });
    
    child.stdin?.write(JSON.stringify(answers));
    child.stdin?.end();
    return;
  }
  
  let correctCount = 0;
  answers.forEach((ans: any) => {
    const q = questions.find((item: any) => item.id === ans.questionId);
    if (q && q.correctAnswer?.toLowerCase().trim() === ans.answer.toLowerCase().trim()) {
      correctCount++;
    }
  });
  
  const scorePercentage = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  res.json({ status: "success", scorePercentage });
});

// Setup dev server or static file handlers
async function boot() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development server middleware loaded.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Serving static production assets from dist/ folder.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running at http://localhost:${PORT}`);
  });
}

boot();
