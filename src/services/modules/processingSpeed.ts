import { AssessmentService } from "../assessment/AssessmentService";
import { AnswerPayload } from "../../types";

export class ProcessingSpeedService {
  static readonly endpoint = "/api/modules/processingSpeed";

  static async start(sessionId: string) {
    return AssessmentService.startModule("processingSpeed", sessionId);
  }

  static async answer(sessionId: string, payload: AnswerPayload) {
    return AssessmentService.submitAnswer("processingSpeed", sessionId, payload);
  }

  static async finish(sessionId: string, answers: AnswerPayload[]) {
    return AssessmentService.finishModule("processingSpeed", sessionId, answers);
  }

  static async getResult(sessionId: string) {
    return AssessmentService.getModuleResult("processingSpeed", sessionId);
  }
}
