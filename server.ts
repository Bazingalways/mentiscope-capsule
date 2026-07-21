import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { execFile } from "child_process";
import { QUESTIONS_DATA } from "./src/config/questionsData";
import { calculateScore } from "./backend/crisisScoringEngine";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Dummy start handler for crisis module to prevent proxy errors
app.post("/api/modules/crisis/start", (req, res) => {
  res.json({ status: "success", totalQuestions: 0, questions: [] });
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

// Crisis Dispatcher endpoints
const crisisEvents = new Map<string, any[]>();

app.post("/api/crisis/assessment/start", (req, res) => {
  const sessionId = req.body.sessionId || `crisis_${Date.now()}`;
  crisisEvents.set(sessionId, []);
  res.json({ success: true, data: { session: { _id: sessionId, status: 'active' }, currentModule: 1 } });
});

app.post("/api/crisis/assessment/event", (req, res) => {
  const { sessionId } = req.body;
  if (!sessionId) return res.json({ success: false });
  const events = crisisEvents.get(sessionId) || [];
  events.push(req.body);
  crisisEvents.set(sessionId, events);
  res.json({ success: true });
});

app.post("/api/crisis/assessment/complete", (req, res) => {
  const { sessionId, studentId } = req.body;
  const events = crisisEvents.get(sessionId) || [];
  const score = calculateScore(events, sessionId, studentId || 'unknown');
  res.json({ success: true, score });
});

// Assessment endpoints
const sessionQuestions = new Map<string, any>();

app.post("/api/modules/:id/start", (req, res, next) => {
  const { id } = req.params;
  if (id === "csr" || id === "processing-speed") return next();

  const { sessionId, session_id } = req.body;
  const actualSessionId = sessionId || session_id;
  
  if (id === "gf") {
    execFile("python", [path.join(process.cwd(), "backend", "gf_engine", "bridge.py")], { maxBuffer: 1024 * 1024 * 50 }, (error, stdout, stderr) => {
      if (error) {
        console.error("Python bridge error:", stderr);
        return res.status(500).json({ status: "error", error: stderr });
      }
      try {
        const result = JSON.parse(stdout);
        sessionQuestions.set(actualSessionId, { type: "gf", ...result });
        res.json({ status: "success", totalQuestions: result.questions.length, questions: result.questions, seed: result.seed });
      } catch(e) {
        res.status(500).json({ status: "error", error: "Failed to parse bridge output" });
      }
    });
  } else {
    const questions = QUESTIONS_DATA[id] || [];
    sessionQuestions.set(actualSessionId, { type: "static", questions });
    res.json({ status: "success", totalQuestions: questions.length, questions });
  }
});

app.post("/api/modules/:id/answer", (req, res, next) => {
  const { id } = req.params;
  if (id === "csr" || id === "processing-speed") return next();

  const { sessionId, answerPayload, session_id, question_id, answer } = req.body;
  const actualSessionId = sessionId || session_id;
  const actualQuestionId = answerPayload?.questionId || question_id;
  const actualAnswer = answerPayload?.answer || answer;
  
  const sessionData = sessionQuestions.get(actualSessionId) as any;
  const questions = sessionData?.questions || [];
  const question = questions.find((q: any) => q.id === actualQuestionId);
  
  const isCorrect = question && actualAnswer
    ? question.correctAnswer?.toLowerCase().trim() === actualAnswer.toLowerCase().trim()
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

app.post("/api/modules/:id/finish", (req, res, next) => {
  const { id } = req.params;
  if (id === "csr" || id === "processing-speed") return next();

  const { sessionId, session_id, answers, seed: clientSeed } = req.body;
  const actualSessionId = sessionId || session_id;
  
  const sessionData = sessionQuestions.get(actualSessionId) as any;
  const questions = sessionData?.questions || [];
  
  if (id === "gf") {
    const seed = clientSeed !== undefined ? clientSeed : sessionData?.seed;
    if (seed === undefined) {
      return res.status(500).json({ status: "error", error: "Session seed not found", scorePercentage: 0 });
    }
    
    const child = execFile("python", [path.join(process.cwd(), "backend", "gf_engine", "bridge.py"), "--evaluate", seed.toString()], { maxBuffer: 1024 * 1024 * 50 }, (error, stdout, stderr) => {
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

// Proxy all API modules requests to the Python backend on port 8000
// Placed AFTER the specific module endpoints so it acts as a fallback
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
    let isCorrectEval = undefined;
    let feedbackStrEval = undefined;

    if (req.method !== "GET" && req.method !== "HEAD" && req.body) {
      proxyBody = { ...req.body };
      
      const moduleId = req.originalUrl.split("/")[3]; // /api/modules/:id/...
      const endpoint = req.originalUrl.split("/")[4];

      if (proxyBody.studentId) {
        proxyBody.student_id = String(proxyBody.studentId);
        delete proxyBody.studentId;
      }
      
      if (proxyBody.answers && endpoint === "finish" && moduleId === "gsm") {
        const asatAns = proxyBody.answers.find((a: any) => a.questionId === "asat_metrics");
        if (asatAns) {
          try {
            const payload = JSON.parse(asatAns.answer);
            proxyBody.scores = payload.scores;
            proxyBody.module_results = payload.moduleResults || payload.module_results;
          } catch(e) {}
        }
        delete proxyBody.answers;
      }
      
      if (proxyBody.sessionId) {
        proxyBody.session_id = proxyBody.sessionId;
        delete proxyBody.sessionId;
      }
      
      if (proxyBody.answerPayload) {
        proxyBody.question_id = proxyBody.answerPayload.questionId;
        proxyBody.answer = proxyBody.answerPayload.answer;
        proxyBody.duration_ms = proxyBody.answerPayload.durationMs || 0;
        
        // Evaluate answer
        if (endpoint === "answer" && QUESTIONS_DATA[moduleId]) {
          const questions = QUESTIONS_DATA[moduleId] || [];
          const question = questions.find((q: any) => q.id === proxyBody.question_id);
          
          isCorrectEval = question 
            ? question.correctAnswer?.toLowerCase().trim() === proxyBody.answer.toLowerCase().trim()
            : false;
            
          proxyBody.correct = isCorrectEval;
          
          feedbackStrEval = isCorrectEval ? "Correct answer!" : `Incorrect. The correct answer was: ${question?.correctAnswer}`;
          if (!isCorrectEval && question && question.svgOptions) {
            const idx = question.svgOptions.findIndex((opt: any) => opt.id === question.correctAnswer);
            if (idx !== -1) {
              const optionLetter = String.fromCharCode(65 + idx);
              feedbackStrEval = `Incorrect. The correct answer was Option ${optionLetter}`;
            }
          }
        }
        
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
    
    // Inject evaluation if we did it
    if (isCorrectEval !== undefined) {
      data.isCorrect = isCorrectEval;
      data.feedback = feedbackStrEval;
    }
    
    res.status(response.status).json(data);
  } catch (error: any) {
    console.error("Proxy error forwarding to Python backend:", error);
    res.status(500).json({ error: "Failed to connect to backend", details: error.message });
  }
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
