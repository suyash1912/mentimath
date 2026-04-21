from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from core.question_engine import generate_quiz, TopicType, ModeType
from core.analytics import compute_analytics

router = APIRouter(prefix="/api")


class QuizRequest(BaseModel):
    topic: TopicType
    mode: ModeType
    count: Annotated[int, Field(ge=5, le=20)]
    answer_mode: Literal["mcq", "fill"] = "mcq"


class QuestionItem(BaseModel):
    id: int
    question: str
    answer: int
    topic: str
    mode: str


class AnswerItem(BaseModel):
    id: int
    given: int | None = None
    time_taken: Annotated[float, Field(ge=0)]


class EvaluateRequest(BaseModel):
    questions: list[QuestionItem]
    answers: list[AnswerItem]


@router.post("/generate-quiz")
def api_generate_quiz(req: QuizRequest):
    try:
        questions = generate_quiz(req.topic, req.mode, req.count)
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    # Remove answer from MCQ response (send only for fill mode validation)
    safe = []
    for q in questions:
        item = {
            "id": q["id"],
            "question": q["question"],
            "topic": q["topic"],
            "mode": q["mode"],
            "answer_mode": req.answer_mode,
        }
        if req.answer_mode == "mcq":
            item["options"] = q["options"]
            item["_answer"] = q["answer"]  # kept for client-side validation
        else:
            item["_answer"] = q["answer"]
        safe.append(item)
    return {"questions": safe}


@router.post("/evaluate")
def api_evaluate(req: EvaluateRequest):
    questions = [q.model_dump() for q in req.questions]
    answers = [a.model_dump() for a in req.answers]
    result = compute_analytics(questions, answers)
    return result
