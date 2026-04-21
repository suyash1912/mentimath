"""
MentiMath Question Engine
Sophisticated question generation for SSC CGL aspirants.
Philosophy: Avoid base-10 bias, uniform distribution, plausible distractors.
"""

import random
import math
from typing import Literal

TopicType = Literal[
    "addition", "subtraction", "multiplication", "division",
    "percentage", "square_roots", "cube_roots", "tables", "arithmetic"
]
ModeType = Literal["easy", "medium", "beast"]


# ─── Operand Ranges ───────────────────────────────────────────────────────────
RANGES = {
    "easy":   (2, 9),
    "medium": (11, 99),
    "beast":  (101, 999),
}

# Non-round operand filter — rejects multiples of 10 with 85% probability
def _smart_rand(lo: int, hi: int, allow_round: bool = False) -> int:
    for _ in range(20):
        n = random.randint(lo, hi)
        if allow_round:
            return n
        if n % 10 != 0 and n % 5 != 0:
            return n
    return random.randint(lo, hi)  # fallback


def _non_repeating_pair(lo: int, hi: int, used: set) -> tuple[int, int]:
    for _ in range(50):
        a = _smart_rand(lo, hi)
        b = _smart_rand(lo, hi)
        if (a, b) not in used and (b, a) not in used:
            used.add((a, b))
            return a, b
    return _smart_rand(lo, hi), _smart_rand(lo, hi)


# ─── Distractor Generation ────────────────────────────────────────────────────
def _plausible_distractors(correct: int | float, n: int = 3) -> list:
    """Generate n plausible wrong answers near the correct answer."""
    distractors = set()
    c = int(correct) if isinstance(correct, float) and correct == int(correct) else correct
    attempts = 0
    while len(distractors) < n and attempts < 100:
        attempts += 1
        strategy = random.choice(["off_carry", "transpose", "percent_off", "nearby"])
        if strategy == "off_carry":
            delta = random.choice([-10, -1, 1, 10, 9, 11, -9, -11])
            candidate = int(c) + delta
        elif strategy == "transpose":
            s = str(int(abs(c)))
            if len(s) >= 2:
                i = random.randint(0, len(s) - 2)
                lst = list(s)
                lst[i], lst[i+1] = lst[i+1], lst[i]
                candidate = int("".join(lst))
            else:
                candidate = int(c) + random.choice([-1, 1, 2, -2])
        elif strategy == "percent_off":
            pct = random.uniform(0.04, 0.15)
            candidate = int(round(float(c) * (1 + random.choice([-1, 1]) * pct)))
        else:
            spread = max(3, int(abs(float(c)) * 0.08))
            candidate = int(c) + random.randint(-spread, spread)
        if candidate != int(c) and candidate > 0:
            distractors.add(candidate)
    # Pad if needed
    while len(distractors) < n:
        distractors.add(int(c) + len(distractors) + 1)
    return list(distractors)[:n]


def _make_options(correct: int | float) -> list[dict]:
    wrongs = _plausible_distractors(correct, 3)
    options = [{"value": int(correct), "label": str(int(correct))}] + \
              [{"value": w, "label": str(w)} for w in wrongs]
    random.shuffle(options)
    return options


# ─── Topic Generators ─────────────────────────────────────────────────────────

def gen_addition(mode: ModeType, used: set) -> dict:
    lo, hi = RANGES[mode]
    if mode == "beast":
        # Multi-addend for beast
        a, b = _non_repeating_pair(lo, hi, used)
        c = _smart_rand(10, 99)
        answer = a + b + c
        text = f"{a} + {b} + {c}"
    else:
        a, b = _non_repeating_pair(lo, hi, used)
        answer = a + b
        text = f"{a} + {b}"
    return {"question": f"{text} = ?", "answer": answer, "options": _make_options(answer)}


def gen_subtraction(mode: ModeType, used: set) -> dict:
    lo, hi = RANGES[mode]
    a, b = _non_repeating_pair(lo, hi, used)
    if a < b:
        a, b = b, a
    answer = a - b
    return {"question": f"{a} − {b} = ?", "answer": answer, "options": _make_options(answer)}


def gen_multiplication(mode: ModeType, used: set) -> dict:
    lo, hi = RANGES[mode]
    if mode == "beast":
        # Mixed: one medium, one small for tractability
        a = _smart_rand(21, 99)
        b = _smart_rand(11, 49)
    else:
        a, b = _non_repeating_pair(lo, hi, used)
    used.add((a, b))
    answer = a * b
    return {"question": f"{a} × {b} = ?", "answer": answer, "options": _make_options(answer)}


def gen_division(mode: ModeType, used: set) -> dict:
    if mode == "beast":
        # Use two-digit divisors and quotients so beast mode stays hard but valid.
        b = _smart_rand(11, 49)
        answer = _smart_rand(11, 49)
    else:
        lo, hi = RANGES[mode]
        b = _smart_rand(lo, min(hi, 49))
        answer = _smart_rand(2, 20 if mode == "easy" else 50)
    a = b * answer
    used.add((a, b))
    return {"question": f"{a} ÷ {b} = ?", "answer": answer, "options": _make_options(answer)}


def gen_percentage(mode: ModeType, used: set) -> dict:
    """Generate varied percentage questions including reverse percentage."""
    style = random.choice(["direct", "reverse", "of_what", "increase"])
    if mode == "easy":
        pct = random.choice([10, 20, 25, 50])
        base = _smart_rand(20, 200)
    elif mode == "medium":
        pct = _smart_rand(11, 89)
        base = _smart_rand(50, 500)
    else:
        pct = _smart_rand(11, 149)
        base = _smart_rand(100, 2000)

    if style == "direct":
        answer = round((pct / 100) * base)
        q = f"{pct}% of {base} = ?"
    elif style == "reverse":
        answer_val = round((pct / 100) * base)
        q = f"{answer_val} is {pct}% of what number?"
        answer = base
    elif style == "of_what":
        part = round((pct / 100) * base)
        q = f"What % is {part} of {base}?"
        answer = pct
    else:
        increase = _smart_rand(5, 40)
        answer = base + round((increase / 100) * base)
        q = f"{base} increased by {increase}% = ?"

    used.add((pct, base))
    return {"question": q, "answer": answer, "options": _make_options(answer)}


def gen_square_roots(mode: ModeType, used: set) -> dict:
    if mode == "easy":
        n = random.choice([4, 9, 16, 25, 36, 49, 64, 81, 100])
        answer = int(math.isqrt(n))
        q = f"√{n} = ?"
    elif mode == "medium":
        base = _smart_rand(11, 30)
        n = base * base
        answer = base
        q = f"√{n} = ?"
    else:
        # Approximate square root of non-perfect squares
        base = _smart_rand(31, 99)
        n = base * base + random.choice([-3, -2, -1, 1, 2, 3])
        approx = round(math.sqrt(n), 1)
        answer = round(approx)
        q = f"Approx. √{n} = ? (nearest integer)"
    used.add((n,))
    return {"question": q, "answer": answer, "options": _make_options(answer)}


def gen_cube_roots(mode: ModeType, used: set) -> dict:
    if mode == "easy":
        base = random.choice([1, 2, 3, 4, 5])
    elif mode == "medium":
        base = random.choice([6, 7, 8, 9, 10, 11, 12])
    else:
        base = _smart_rand(13, 25)
    n = base ** 3
    used.add((n,))
    return {
        "question": f"∛{n} = ?",
        "answer": base,
        "options": _make_options(base)
    }


def gen_tables(mode: ModeType, used: set) -> dict:
    if mode == "easy":
        table = random.randint(2, 9)
        mult = random.randint(2, 10)
    elif mode == "medium":
        table = random.randint(11, 20)
        mult = random.randint(3, 15)
    else:
        table = random.randint(16, 30)
        mult = random.randint(6, 20)
    answer = table * mult
    used.add((table, mult))
    return {
        "question": f"{table} × {mult} = ?",
        "answer": answer,
        "options": _make_options(answer)
    }


def gen_arithmetic(mode: ModeType, used: set) -> dict:
    """Mixed multi-step arithmetic — SSC CGL simplification style."""
    if mode == "easy":
        a = _smart_rand(2, 9)
        b = _smart_rand(2, 9)
        c = _smart_rand(2, 9)
        ops = random.choice([
            (f"{a} × {b} + {c}", a * b + c),
            (f"{a} + {b} × {c}", a + b * c),
        ])
    elif mode == "medium":
        a = _smart_rand(11, 50)
        b = _smart_rand(2, 12)
        c = _smart_rand(11, 40)
        d = _smart_rand(2, 9)
        ops = random.choice([
            (f"{a} × {b} − {c}", a * b - c),
            (f"{a} + {b} × {c} − {d}", a + b * c - d),
            (f"({a} + {b}) × {d}", (a + b) * d),
        ])
    else:
        a = _smart_rand(21, 89)
        b = _smart_rand(11, 49)
        c = _smart_rand(21, 79)
        d = _smart_rand(11, 39)
        ops = random.choice([
            (f"({a} × {b}) − ({c} × {d})", (a * b) - (c * d)),
            (f"{a} × {b} + {c} × {d}", a * b + c * d),
            (f"({a} + {b})² − {c}", (a + b) ** 2 - c),
        ])
    q, answer = ops
    used.add(hash(q))
    return {"question": f"{q} = ?", "answer": answer, "options": _make_options(answer)}


# ─── Dispatcher ───────────────────────────────────────────────────────────────
GENERATORS = {
    "addition":      gen_addition,
    "subtraction":   gen_subtraction,
    "multiplication": gen_multiplication,
    "division":      gen_division,
    "percentage":    gen_percentage,
    "square_roots":  gen_square_roots,
    "cube_roots":    gen_cube_roots,
    "tables":        gen_tables,
    "arithmetic":    gen_arithmetic,
}


def generate_quiz(topic: TopicType, mode: ModeType, count: int) -> list[dict]:
    """Generate `count` unique questions for a given topic and mode."""
    if topic not in GENERATORS:
        raise ValueError(f"Unsupported topic: {topic}")

    generator = GENERATORS[topic]
    used: set = set()
    questions = []
    attempts = 0
    while len(questions) < count and attempts < count * 10:
        attempts += 1
        try:
            q = generator(mode, used)
            q["id"] = len(questions)
            q["topic"] = topic
            q["mode"] = mode
            questions.append(q)
        except Exception:
            continue
    if len(questions) != count:
        raise RuntimeError(
            f"Could not generate {count} questions for topic={topic} mode={mode}"
        )
    return questions
