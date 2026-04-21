"""
MentiMath Analytics Engine
Computes performance metrics from quiz submission.
"""
def compute_analytics(questions: list[dict], answers: list[dict]) -> dict:
    """
    questions: list of {id, answer, topic, mode}
    answers:   list of {id, given, time_taken}
    Returns comprehensive analytics payload.
    """
    total = len(questions)
    ans_map = {a["id"]: a for a in answers}

    correct = 0
    wrong = 0
    unattempted = 0
    times = []
    wrong_qs = []
    per_question = []

    for q in questions:
        qid = q["id"]
        a = ans_map.get(qid)
        correct_answer = q.get("answer", q.get("_answer"))
        t = a["time_taken"] if a else 0
        times.append(t)

        if not a or a["given"] is None:
            unattempted += 1
            status = "unattempted"
        elif correct_answer is not None and int(a["given"]) == int(correct_answer):
            correct += 1
            status = "correct"
        else:
            wrong += 1
            status = "wrong"
            wrong_qs.append({
                "question": q["question"],
                "your_answer": a["given"],
                "correct_answer": correct_answer,
            })

        per_question.append({
            "id": qid,
            "status": status,
            "time": t,
            "question": q["question"],
        })

    accuracy = round((correct / total) * 100) if total else 0
    avg_time = round(sum(times) / len(times), 1) if times else 0
    total_time = sum(times)

    # SSC CGL readiness score (composite)
    time_score = max(0, 100 - (avg_time - 5) * 3) if avg_time > 5 else 100
    readiness = round((accuracy * 0.65) + (min(time_score, 100) * 0.35))

    if readiness >= 85:
        level = "Exam Ready 🏆"
        level_color = "#10b981"
    elif readiness >= 65:
        level = "Getting There 🔥"
        level_color = "#f59e0b"
    elif readiness >= 40:
        level = "Keep Grinding 💪"
        level_color = "#6366f1"
    else:
        level = "Needs Practice 📚"
        level_color = "#ef4444"

    # Keep API text console-safe on Windows terminals that are not UTF-8.
    if level.startswith("Exam Ready"):
        level = "Exam Ready"
    elif level.startswith("Getting There"):
        level = "Getting There"
    elif level.startswith("Keep Grinding"):
        level = "Keep Grinding"
    elif level.startswith("Needs Practice"):
        level = "Needs Practice"

    return {
        "total": total,
        "correct": correct,
        "wrong": wrong,
        "unattempted": unattempted,
        "accuracy": accuracy,
        "avg_time": avg_time,
        "total_time": total_time,
        "readiness": readiness,
        "level": level,
        "level_color": level_color,
        "per_question": per_question,
        "wrong_questions": wrong_qs,
        "times": times,
    }
