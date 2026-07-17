import { AnswerPayload } from "../../types";

export class ProcessingSpeedService {
  static readonly endpoint = "/api/modules/processing-speed";

  private static async request<T>(path: string, init: RequestInit): Promise<T> {
    const response = await fetch(`${this.endpoint}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...init.headers }
    });
    if (!response.ok) throw new Error(`Processing Speed API failed (${response.status})`);
    return response.json() as Promise<T>;
  }

  static async start(sessionId: string, studentId?: string) {
    return this.request<any>("/start", { method: "POST", body: JSON.stringify({ session_id: sessionId, student_id: studentId }) });
  }

  static async answer(sessionId: string, payload: AnswerPayload) {
    return this.request<any>(`/answer`, { method: "POST", body: JSON.stringify({ session_id: sessionId, question_id: payload.questionId, answer: payload.answer, duration_ms: payload.durationMs }) });
  }

  static async finish(sessionId: string, answers: AnswerPayload[], seed?: number) {
    return this.request<any>(`/finish`, { method: "POST", body: JSON.stringify({ session_id: sessionId, answers, seed }) });
  }

  static async getResult(sessionId: string) {
    return this.request<any>(`/result?session_id=${encodeURIComponent(sessionId)}`, { method: "GET" });
  }
}
