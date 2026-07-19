from datetime import datetime
import json
import logging
from functools import lru_cache

from modules.fluid_intelligence.puzzle_engine import AssessmentBuilder
from modules.fluid_intelligence.renderer import SVGRenderer
from modules.fluid_intelligence.scorer import AssessmentScorer
from modules.fluid_intelligence.analytics import AnalyticsEngine
from modules.fluid_intelligence.models import InteractionEvent, EventType
from modules.fluid_intelligence.repositories.assessment_repository import FluidIntelligenceRepository

logger = logging.getLogger(__name__)

@lru_cache(maxsize=128)
def _get_cached_assessment(seed: str):
    import hashlib
    int_seed = int(hashlib.md5(seed.encode()).hexdigest(), 16) % (2**32)
    builder = AssessmentBuilder()
    return builder.__class__(seed=int_seed).with_progression().build()

class FluidIntelligenceAssessmentService:
    def __init__(self, repository: FluidIntelligenceRepository):
        self.repository = repository
        self.renderer = SVGRenderer()
        self.scorer = AssessmentScorer()
        self.analytics = AnalyticsEngine()

    def _build_assessment(self, seed: str):
        return _get_cached_assessment(seed)

    def start(self, session_id: str, student_id: str | None) -> dict:
        self.repository.ensure_session(session_id, student_id)
        assessment = self._build_assessment(session_id)
        questions = []
        for p_idx, puzzle in enumerate(assessment.puzzles):
            examples = []
            for ex in puzzle.examples:
                examples.append({
                    "inputSvg": self.renderer.render_card(ex.input_card),
                    "outputSvg": self.renderer.render_card(ex.output_card)
                })
            options = []
            for opt in puzzle.question.options:
                options.append({
                    "id": opt.option_id,
                    "svgContent": self.renderer.render_card(opt.card)
                })
            q_payload = {
                "id": puzzle.puzzle_id,
                "type": "svg-matrix",
                "text": "Identify the pattern to find the missing puzzle output.",
                "story": f"Rule Family: {puzzle.hidden_rule.family.value}",
                "difficulty": puzzle.difficulty.value,
                "svgContent": self.renderer.render_card(puzzle.question.input_card),
                "examples": examples,
                "svgOptions": options,
                "correctAnswer": puzzle.question.correct_option_id
            }
            questions.append(q_payload)
        return {"status": "success", "totalQuestions": len(questions), "questions": questions}

    def answer(self, session_id: str, question_id: str, answer: str, duration_ms: int) -> dict:
        assessment = self._build_assessment(session_id)
        puzzle = next((p for p in assessment.puzzles if p.puzzle_id == question_id), None)
        is_correct = False
        difficulty = "medium"
        feedback = "Invalid puzzle."
        if puzzle:
            is_correct = puzzle.question.is_correct(answer)
            difficulty = puzzle.difficulty.value
            if is_correct:
                feedback = "Correct! The pattern matches the rule."
            else:
                try:
                    idx = next(i for i, opt in enumerate(puzzle.question.options) if opt.option_id == puzzle.question.correct_option_id)
                    option_letter = chr(65 + idx)
                    feedback = f"Incorrect. The correct answer was Option {option_letter}."
                except StopIteration:
                    feedback = f"Incorrect. The correct answer was {puzzle.question.correct_option_id}."
        self.repository.record_answer(session_id, question_id, answer, is_correct, duration_ms, difficulty)
        return {"isCorrect": is_correct, "feedback": feedback}

    def finish(self, session_id: str) -> dict:
        assessment = self._build_assessment(session_id)
        raw_responses = self.repository.responses(session_id)
        raw_events = self.repository.events(session_id)
        
        valid_puzzle_ids = {p.puzzle_id for p in assessment.puzzles}
        responses_map = {r.item_id: r.response for r in raw_responses if r.item_id in valid_puzzle_ids}
        
        events = []
        for e in raw_events:
            if e.payload.get("item_id") in valid_puzzle_ids:
                events.append(InteractionEvent(
                    event_type=EventType.ANSWER_SUBMITTED,
                    puzzle_id=e.payload.get("item_id"),
                    reaction_time_ms=e.payload.get("reaction_time_ms"),
                    difficulty=e.payload.get("difficulty")
                ))
        score_report = self.scorer.score(assessment, responses_map, events)
        analytics_report = self.analytics.analyze(assessment, responses_map, events)
        combined_payload = {"score": score_report.to_dict(), "analytics": analytics_report.to_dict()}
        self.repository.save_result(session_id, score_report.normalized_score, combined_payload)
        return {"status": "completed", "scorePercentage": score_report.normalized_score, "metrics": combined_payload}

    def result(self, session_id: str) -> dict | None:
        result = self.repository.result(session_id)
        if not result:
            return None
        return {"moduleId": "gf", "score": result.score_percentage, "metrics": result.payload}

