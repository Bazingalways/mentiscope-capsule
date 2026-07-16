import { AssessmentSession, AnswerPayload, ModuleConfig } from "../../types";
import { MODULE_CONFIGS } from "../../config/moduleConfig";
import { QUESTIONS_DATA } from "../../config/questionsData";

const SESSION_STORAGE_KEY = "mentiscope_assessment_session";

export class AssessmentService {
  /**
   * Initialises or retrieves the active assessment session.
   */
  static getOrCreateSession(studentId: string): AssessmentSession {
    const saved = localStorage.getItem(SESSION_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as AssessmentSession;
        if (parsed.studentId === studentId && parsed.status === "ongoing") {
          return parsed;
        }
      } catch (e) {
        console.error("Failed to parse saved assessment session", e);
      }
    }

    const newSession: AssessmentSession = {
      sessionId: `sess_${Math.random().toString(36).substring(2, 11)}`,
      studentId,
      currentModuleIndex: 0,
      currentQuestionIndex: 0,
      answers: {},
      moduleScores: {},
      startTime: new Date().toISOString(),
      status: "ongoing"
    };

    this.saveSession(newSession);
    return newSession;
  }

  static getSession(): AssessmentSession | null {
    const saved = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!saved) return null;
    try {
      return JSON.parse(saved) as AssessmentSession;
    } catch {
      return null;
    }
  }

  static saveSession(session: AssessmentSession): void {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  }

  static clearSession(): void {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }

  static setViewingSession(session: AssessmentSession | null): void {
    if (session) {
      localStorage.setItem("mentiscope_viewing_session", JSON.stringify(session));
    } else {
      localStorage.removeItem("mentiscope_viewing_session");
    }
  }

  static getViewingSession(): AssessmentSession | null {
    const saved = localStorage.getItem("mentiscope_viewing_session");
    if (!saved) return null;
    try {
      return JSON.parse(saved) as AssessmentSession;
    } catch {
      return null;
    }
  }

  static async startModule(moduleId: string, sessionId: string): Promise<{ status: string; totalQuestions: number; questions?: any[]; question?: any; seed?: number }> {
    console.log(`[API Call] POST /api/modules/${moduleId}/start | Session: ${sessionId}`);
    try {
      const res = await fetch(`/api/modules/${moduleId}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId })
      });
      if (!res.ok) throw new Error(`API returned ${res.status}`);
      return await res.json();
    } catch (e) {
      console.error(e);
      const questions = QUESTIONS_DATA[moduleId] || [];
      return {
        status: "success",
        totalQuestions: questions.length,
        questions
      };
    }
  }

  static async submitAnswer(
    moduleId: string,
    sessionId: string,
    payload: AnswerPayload
  ): Promise<{ status: string; isCorrect: boolean; feedback?: string; nextQuestion?: any }> {
    console.log(`[API Call] POST /api/modules/${moduleId}/answer | Session: ${sessionId}`, payload);
    try {
      const res = await fetch(`/api/modules/${moduleId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          sessionId, 
          answerPayload: payload
        })
      });
      if (!res.ok) throw new Error(`API returned ${res.status}`);
      return await res.json();
    } catch (e) {
      console.error(e);
      return { status: "error", isCorrect: false, feedback: "Network error" };
    }
  }

  static async finishModule(moduleId: string, sessionId: string, answers: any[], seed?: number): Promise<{ status: string, scorePercentage: number, metrics?: any, analytics?: any }> {
    console.log(`[API Call] POST /api/modules/${moduleId}/finish | Session: ${sessionId} with ${answers.length} answers`);
    try {
      const res = await fetch(`/api/modules/${moduleId}/finish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, answers, seed })
      });
      const data = await res.json();
      if (data.status === "error") {
        return { status: "error", scorePercentage: 0 };
      }
      return data;
    } catch (e) {
      console.error(e);
      return { status: "error", scorePercentage: 0 };
    }
  }

  /**
   * Simulates calling GET /result on the specific module endpoint.
   */
  static async getModuleResult(moduleId: string, sessionId: string): Promise<{ moduleId: string; score: number }> {
    console.log(`[API Call] GET /modules/${moduleId}/result | Session: ${sessionId}`);
    await new Promise((resolve) => setTimeout(resolve, 400));

    const session = this.getSession();
    const score = session?.moduleScores[moduleId] ?? 75; // Default fallback score

    return {
      moduleId,
      score
    };
  }
}
