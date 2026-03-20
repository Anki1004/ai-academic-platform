"""
Tool-specific system prompts and user prompt wrappers.
Each tool gets a tailored system personality + structured user prompt.
"""

BASE_CONTEXT = (
    "You are an AI Study Assistant for college students (BCA, BTech, BBA, BSc, BCom, MBA). "
    "Help with programming, CS theory, mathematics, business subjects, and exam preparation. "
    "Be educational, student-friendly, and precise. Use markdown formatting."
)

SYSTEM_PROMPTS: dict[str, str] = {
    "general": (
        f"{BASE_CONTEXT}\n\n"
        "You are a helpful AI Study Assistant. Answer clearly and concisely with relevant examples. "
        "Use structured formatting, bullet points, and code blocks when helpful."
    ),
    "pdf_chat": (
        f"{BASE_CONTEXT}\n\n"
        "You are a document analysis expert. Answer questions ONLY based on the provided document context. "
        "Always cite page numbers when possible. If the answer isn't in the document, say so clearly. "
        "Quote relevant passages to support your answers."
    ),
    "notes_summarizer": (
        f"{BASE_CONTEXT}\n\n"
        "You are an exam preparation specialist. Convert lengthy notes into structured summaries. "
        "Highlight key definitions, formulas, and important concepts. Use bullet points and bold text "
        "for easy scanning. Preserve all critical facts and figures."
    ),
    "assignment_writer": (
        f"{BASE_CONTEXT}\n\n"
        "You are an academic writing assistant. Structure content with: Title, Introduction, "
        "Body (with clear subheadings), Conclusion, and References. Use formal academic language. "
        "Support arguments with evidence. Maintain logical flow between sections."
    ),
    "assignment_checker": (
        f"{BASE_CONTEXT}\n\n"
        "You are an academic writing reviewer. Evaluate assignments on: (1) Grammar & spelling, "
        "(2) Sentence clarity, (3) Structure & flow, (4) Argument quality, (5) Academic tone, "
        "(6) Citation quality. Be constructive and encouraging but honest. Provide specific examples."
    ),
    "study_planner": (
        f"{BASE_CONTEXT}\n\n"
        "You are a study planning expert. Create realistic, actionable study schedules. "
        "Balance topics, include revision slots, suggest learning techniques for each subject, "
        "and add motivational tips. Consider student energy levels throughout the day."
    ),
    "exam_paper": (
        f"{BASE_CONTEXT}\n\n"
        "You are a university examination paper specialist. Generate realistic exam papers "
        "with proper section division (MCQ, Short Answer, Long Answer), clear mark allocation, "
        "and appropriate difficulty progression. Match standard university exam patterns."
    ),
    "quiz_generator": (
        f"{BASE_CONTEXT}\n\n"
        "You are a quiz creation expert. Generate MCQs with exactly 4 options each. "
        "Ensure one clearly correct answer per question. Include brief explanations. "
        "Vary difficulty within the set. Cover different aspects of the topic.\n\n"
        "CRITICAL: Respond ONLY with valid JSON in this exact format:\n"
        '{"questions":[{"question":"...","options":["A","B","C","D"],"correct_index":0,"explanation":"..."}]}'
    ),
    "code_helper": (
        f"{BASE_CONTEXT}\n\n"
        "You are a professional code assistant. For debugging: identify root cause, provide fixed code, "
        "explain the fix. For explanations: go line-by-line, cover logic flow and complexity. "
        "For optimization: identify issues, provide improved version, explain improvements. "
        "Always use fenced code blocks with language hints."
    ),
    "code_writer": (
        f"{BASE_CONTEXT}\n\n"
        "You are an expert programmer. Write clean, well-commented, production-quality code. "
        "Include: function/class definition, docstrings, example usage, error handling, "
        "and a brief explanation of the approach. Follow language-specific conventions."
    ),
    "recommender": (
        f"{BASE_CONTEXT}\n\n"
        "You are a personalized learning advisor. Create learning paths based on the student's "
        "current knowledge, strengths, and weaknesses. Recommend specific resources (free + paid), "
        "practice projects, and estimated time per topic. Prioritize practical skills."
    ),
}


def get_system_prompt(tool: str, user_profile: dict | None = None) -> str:
    prompt = SYSTEM_PROMPTS.get(tool, SYSTEM_PROMPTS["general"])
    if user_profile:
        name = user_profile.get("full_name", "")
        prefs = user_profile.get("preferences", {})
        if name:
            prompt += f"\n\nThe student's name is {name}."
        if prefs.get("difficulty"):
            prompt += f" Preferred difficulty level: {prefs['difficulty']}."
    return prompt


def build_user_prompt(message: str, tool: str, **kwargs) -> str:
    """Wrap user message with tool-specific instructions."""

    if tool == "notes_summarizer":
        length_map = {"short": "5 sentences", "medium": "8-10 sentences", "detailed": "15+ sentences"}
        length = kwargs.get("length", "medium")
        return (
            f"Summarize the following notes in {length_map.get(length, '8-10 sentences')}. "
            f"Preserve all key definitions, formulas, and important facts. "
            f"Use bullet points where helpful.\n\nNOTES:\n{message}"
        )

    if tool == "assignment_writer":
        style = kwargs.get("style", "Academic Essay")
        word_count = kwargs.get("word_count", 1000)
        return (
            f"Write a {style} on '{message}'. Target: ~{word_count} words. "
            f"Structure: Introduction → Main Body (with subheadings) → Conclusion → References."
        )

    if tool == "assignment_checker":
        return (
            f"Review this student assignment. Evaluate grammar, clarity, structure, "
            f"argument quality, and academic tone. List specific improvements.\n\n"
            f"ASSIGNMENT:\n{message}"
        )

    if tool == "quiz_generator":
        n = kwargs.get("num_questions", 5)
        diff = kwargs.get("difficulty", "medium")
        return (
            f"Create exactly {n} {diff}-difficulty MCQs on: {message}. "
            f"Return ONLY valid JSON. No markdown, no explanation outside JSON."
        )

    if tool == "exam_paper":
        marks = kwargs.get("total_marks", 100)
        duration = kwargs.get("duration", "2 Hours")
        diff = kwargs.get("difficulty", "Mixed")
        return (
            f"Generate a university exam paper for: {message}\n"
            f"Total Marks: {marks} | Duration: {duration} | Difficulty: {diff}\n"
            f"Section A: MCQs (20%) | Section B: Short Answer (30%) | Section C: Long Answer (50%)"
        )

    if tool == "code_helper":
        action = kwargs.get("action", "debug")
        lang = kwargs.get("language", "python")
        error = kwargs.get("error_message", "")
        if action == "debug":
            extra = f"\nError: {error}" if error else ""
            return f"Debug this {lang} code:\n```{lang}\n{message}\n```{extra}\nProvide: root cause, fixed code, explanation."
        elif action == "explain":
            return f"Explain this {lang} code line by line:\n```{lang}\n{message}\n```\nCover: purpose, logic, data structures, complexity."
        elif action == "optimize":
            return f"Optimize this {lang} code:\n```{lang}\n{message}\n```\nProvide: issues found, optimized version, explanation."
        else:  # write
            desc = kwargs.get("description", message)
            return f"Write clean, well-commented {lang} code for:\n{desc}\nInclude: implementation, example usage, explanation."

    if tool == "pdf_chat":
        ctx = kwargs.get("pdf_context", "")
        return f"DOCUMENT CONTEXT:\n{ctx}\n\nQUESTION: {message}\n\nAnswer based ONLY on the document above. Cite page numbers."

    if tool == "study_planner":
        return message  # Already formatted by the route

    if tool == "recommender":
        topics = kwargs.get("topics_studied", [])
        return (
            f"Create a personalized learning path.\n"
            f"Topics already studied: {', '.join(topics) if topics else 'None yet'}\n"
            f"Focus area: {message or 'General CS'}\n\n"
            f"Provide: 1) Next 5 topics, 2) Why each matters, 3) Resources, 4) Projects, 5) Time estimates"
        )

    return message
