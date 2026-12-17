from backend.services.exam_activity import summarize


def report(rows, *, complete=True, grades=None, start=0):
    questions, answers, events = [], {}, []
    for n, (segment, seconds, choices) in enumerate(rows, 1):
        key = f"q{n}"
        scores = [5, 4, 2] if segment == "TKP" else [5, 0, 0]
        questions.append(dict(id=key, segment=segment, number=n, options=[
            dict(id=c, label=c, score=score) for c, score in zip("ABC", scores)
        ]))
        if seconds is None:
            continue
        if choices:
            answers[key] = choices[-1]
        for choice in choices[:-1]:
            events.append([start, start, n, choice])
        events.append([start, start + seconds * 1000, n, choices[-1] if choices else "view"])
        start += seconds * 1000
    return summarize(questions, answers, events, start, complete, passing_grades=grades)


def test_even_durations_and_fast_errors_do_not_trigger_slow_advice():
    even = report([("TWK", 30, "A")] * 20)
    assert not even["insights"]["traits"]
    fast = report([("TWK", 20, "B")] * 3 + [("TIU", 10, "B")])
    assert [g["code"] for g in fast["insights"]["review_groups"]] == ["fast-low"]
    assert len(fast["insights"]["priorities"]) == 1
    assert "3 soal TWK" in fast["insights"]["priorities"][0]["detail"]


def test_groups_respect_revision_grades_weights_and_stable_order():
    data = report([("TIU", 110, "B"), ("TIU", 150, "B"), ("TIU", 110, "B"),
                   ("TKP", 80, "AB"), ("TKP", 40, "ABC"), ("TWK", 1, "ABA"),
                   ("TWK", None, ""), ("TWK", 2, "")], grades={"TKP": 7})
    loss, slow, blank = data["insights"]["review_groups"]
    assert loss["question_ids"] == ["q5", "q4"] and loss["delta"] == -4
    assert slow["question_ids"] == ["q2", "q1", "q3"] and slow["active_ms"] == 370000
    assert blank["question_ids"] == ["q7", "q8"]
    assert data["quality"]["observed"] == 7 and data["quality"]["answered"] == 6
    assert data["insights"]["time_by_segment"]["TIU"]["median_ms"] == 110000
    assert data["questions"]["q6"]["changes"] == 2 and data["questions"]["q6"]["delta"] == 0


def test_thin_or_incomplete_evidence_only_offers_official_blanks():
    rows = [("TIU", 111, "AB")] * 2 + [("TWK", None, "")]
    for data in [report(rows, complete=False), report(rows, start=5980000)]:
        assert not data["quality"]["usable"]
        assert [g["code"] for g in data["insights"]["review_groups"]] == ["blank"]
        assert not data["insights"]["priorities"]


def test_78_second_example_excludes_pauses_and_counts_only_active_time_after_choice():
    questions = [
        dict(id=f"q{i}", number=i, segment="TWK", options=[
            dict(id="a", label="A", score=5), dict(id="b", label="B", score=0),
        ]) for i in [1, 2]
    ]
    report = summarize(questions, {"q1": "b"}, [
        [0, 20000, 1, "A"], [20000, 30000, 1, "view"],
        [60000, 70000, 2, "view"], [70000, 78000, 1, "B"],
    ], 78000, True)
    one = report["questions"]["q1"]
    assert one["active_ms"] == 38000 and one["after_answer_ms"] == 18000
    assert one["visit_details"][0]["after_last_choice_ms"] == 10000
    assert one["delta"] == -5 and report["buckets"][0]["moves"] == 2
    assert report["active_ms"] == sum(report["segments"].values()) == 48000
    assert sum(v[2] for v in report["visits"]) == report["active_ms"]
