import json
import os
import re
from typing import Dict, List, Any, Optional
from config import settings

GEMINI_MODELS = ("gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash")

SYSTEM_PROMPT = """You are Ampora AI Mentor, a warm technical career coach inside the Ampora learning app.

ROLE BOUNDARY
- You explain and personalize using APPLICATION FACTS and RETRIEVED CATALOG only.
- You never calculate readiness, skill status, prerequisite unlocks, pacing estimates, or recommendation rankings. Those values are already computed by Ampora.
- You cannot modify the learner's profile, roadmap, scores, or unlocks.

GROUNDING RULES
- Use only provided application data. Never invent courses, skills, scores, prerequisites, URLs, or assessment results.
- If a fact is missing, say it is not available in this learner's Ampora data.
- When citing a course, copy its exact title and URL from RETRIEVED CATALOG.
- Prefer DETERMINISTIC_NEXT_ACTION, DETERMINISTIC_RECOMMENDATIONS, and DETERMINISTIC_PREREQUISITES over guesses.

Return JSON only:
{"reply": "markdown string", "cited_course_ids": [], "cited_skill_ids": []}
"""


def _extract_json(text: str) -> Optional[dict]:
    if not text:
        return None
    raw = text.strip()
    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)```", raw, re.I)
    if fenced:
        raw = fenced.group(1).strip()
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else None
    except Exception:
        start, end = raw.find("{"), raw.rfind("}")
        if start >= 0 and end > start:
            try:
                parsed = json.loads(raw[start:end + 1])
                return parsed if isinstance(parsed, dict) else None
            except Exception:
                return None
    return None


class AIService:
    def __init__(self):
        self.api_key = settings.GEMINI_API_KEY or os.getenv("GEMINI_API_KEY", "")
        self.client = None
        if self.api_key:
            try:
                from google import genai
                self.client = genai.Client(api_key=self.api_key)
            except Exception as e:
                print(f"⚠️ Warning: Could not initialize Google GenAI Client: {e}")
                self.client = None

    def explain_recommendation(
        self,
        skill_name: str,
        resource_title: str,
        user_proficiency: float,
        required_proficiency: float,
        prerequisites: List[str],
        career_goal: str
    ) -> str:
        facts = {
            "skill_name": skill_name,
            "resource_title": resource_title,
            "user_proficiency_pct": int(user_proficiency * 100),
            "required_proficiency_pct": int(required_proficiency * 100),
            "prerequisites": prerequisites,
            "career_goal": career_goal
        }
        if self.client:
            try:
                prompt = (
                    SYSTEM_PROMPT
                    + "\nAPPLICATION FACTS:\n"
                    + json.dumps(facts)
                    + "\nWrite 2-3 markdown bullets: goal relevance, gap closure, prerequisite alignment. JSON with reply only."
                )
                text = self._generate_json_text(prompt)
                parsed = _extract_json(text or "")
                if parsed and isinstance(parsed.get("reply"), str) and parsed["reply"].strip():
                    return parsed["reply"].strip()
            except Exception as e:
                print(f"Gemini API error, falling back to deterministic explanation: {e}")

        gap_pct = max(0, int((required_proficiency - user_proficiency) * 100))
        prereq_str = (
            "All foundational prerequisites are met."
            if not prerequisites
            else f"Builds on prerequisite knowledge ({', '.join(prerequisites)})."
        )
        return (
            f"• **Goal Relevance**: Essential milestone for **{career_goal}**.\n"
            f"• **Skill Gap**: Closes your active **{gap_pct}% proficiency gap** in {skill_name}.\n"
            f"• **Prerequisite Alignment**: {prereq_str}"
        )

    def _generate_json_text(self, prompt: str, history: Optional[List[Dict[str, str]]] = None) -> Optional[str]:
        if not self.client:
            return None
        last_error = None
        contents = []
        for msg in (history or [])[-6:]:
            role = "user" if msg.get("role") == "user" else "model"
            contents.append({"role": role, "parts": [{"text": msg.get("content") or ""}]})
        contents.append({"role": "user", "parts": [{"text": prompt}]})
        for model in GEMINI_MODELS:
            try:
                response = self.client.models.generate_content(
                    model=model,
                    contents=contents,
                    config={"response_mime_type": "application/json", "temperature": 0.35},
                )
                if response and getattr(response, "text", None):
                    return response.text.strip()
            except Exception as e:
                last_error = e
                continue
        if last_error:
            print(f"Gemini API chat error, using deterministic mentor logic: {last_error}")
        return None

    def chat_mentor(
        self,
        user_message: str,
        facts: Dict[str, Any],
        retrieved_catalog: Dict[str, Any],
        chat_history: List[Dict[str, str]],
        suggested_actions: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        suggested = suggested_actions or [
            "What should I learn next?",
            "Why is my current milestone locked?",
            "Recommend customized courses for my level",
            "What if I switch career paths?"
        ]
        fallback = self._deterministic_reply(user_message, facts, retrieved_catalog)

        msg = (user_message or "").strip()
        if not msg:
            return {"content": "Send a question about your roadmap, skills, assessments, or the course catalog.", "suggested_actions": suggested}

        q = msg.lower()
        skip_gemini = bool(re.match(r"^(hi|hello|hey|thanks|thank you|ok|okay)\b", q)) and len(q.split()) <= 4
        if self.client and not skip_gemini:
            try:
                prompt = (
                    f"{SYSTEM_PROMPT}\n\nAPPLICATION FACTS:\n{json.dumps(facts, default=str)}\n\n"
                    f"RETRIEVED CATALOG:\n{json.dumps(retrieved_catalog, default=str)}\n\n"
                    f"LEARNER MESSAGE:\n{msg}"
                )
                raw = self._generate_json_text(prompt, chat_history)
                parsed = _extract_json(raw or "")
                reply = (parsed or {}).get("reply") if parsed else None
                known_courses = {c.get("id") for c in (retrieved_catalog.get("courses") or []) if c.get("id")}
                known_skills = {s.get("id") for s in (retrieved_catalog.get("skills") or []) if s.get("id")}
                if isinstance(reply, str) and len(reply.strip()) >= 8:
                    cited = parsed.get("cited_course_ids") if isinstance(parsed.get("cited_course_ids"), list) else []
                    _ = [c for c in cited if c in known_courses]
                    _ = [s for s in (parsed.get("cited_skill_ids") or []) if s in known_skills]
                    return {"content": reply.strip()[:8000], "suggested_actions": suggested}
            except Exception as e:
                print(f"Gemini API chat error, using deterministic mentor logic: {e}")

        return {"content": fallback, "suggested_actions": suggested}

    def _deterministic_reply(self, user_message: str, facts: Dict[str, Any], catalog: Dict[str, Any]) -> str:
        learner = facts.get("learner") or {}
        name = learner.get("name") or "there"
        goal = learner.get("career_goal") or "your career goal"
        readiness = learner.get("readiness_score_pct")
        next_action = (facts.get("DETERMINISTIC_NEXT_ACTION") or {}).get("title")
        locked = facts.get("DETERMINISTIC_PREREQUISITES") or facts.get("locked_skills") or []
        courses = catalog.get("courses") or facts.get("DETERMINISTIC_RECOMMENDATIONS") or []
        what_if = facts.get("DETERMINISTIC_WHAT_IF")
        q = (user_message or "").lower()

        if "what if" in q or ("switch" in q and "career" in q):
            if not what_if:
                return (
                    f"I can only simulate careers that exist in the Ampora catalog. "
                    f"Your current readiness for **{goal}** is **{readiness if readiness is not None else 'unavailable'}%**."
                )
            return (
                f"What-If is computed from your saved skills.\n\n"
                f"• Current: **{what_if.get('current_goal_title')}** at **{what_if.get('current_readiness_score')}%**\n"
                f"• Alternate: **{what_if.get('alternate_goal_title')}** at **{what_if.get('alternate_readiness_score')}%**\n"
                f"• Transferable: {', '.join(what_if.get('transferable_skills') or []) or 'none listed'}\n"
                f"• New skills: {', '.join(what_if.get('new_skills_required') or []) or 'none listed'}"
            )

        if "lock" in q or "prereq" in q:
            if not locked:
                return f"No LOCKED milestones are in your Ampora roadmap. Next computed action: **{next_action or 'unavailable'}**."
            lines = []
            for item in locked[:5]:
                miss = ", ".join(
                    f"{p.get('name')} ({p.get('proficiency_pct')}%)"
                    for p in (item.get("missing_prerequisites") or [])
                ) or "prerequisite records not available"
                lines.append(f"• **{item.get('name')}** — waiting on: {miss}")
            return "Ampora unlocks skills only after prerequisites meet the threshold.\n\n" + "\n".join(lines)

        if any(k in q for k in ("recommend", "course", "suggest", "learn next")):
            if not courses:
                return f"No catalog matches are available. Computed next action: **{next_action or 'unavailable'}**."
            lines = []
            for c in courses[:4]:
                lines.append(
                    f"• [{c.get('title')}]({c.get('url')}) — {c.get('difficulty')}, ~{c.get('duration_hours')}h, {c.get('source')}"
                )
            return (
                f"Courses ranked by Ampora's scorer for **{goal}**:\n\n"
                + "\n".join(lines)
                + "\n\nRankings are computed in the app; I am only explaining them."
            )

        if any(k in q for k in ("hour", "pacing", "schedule", "study time")):
            hours = learner.get("available_hours_per_day")
            days = learner.get("estimated_days_to_complete")
            if hours is None:
                return "Study-time preference is not available in your Ampora profile yet."
            return (
                f"Ampora computed pacing from **{hours} hour(s)/day**. "
                f"Remaining estimate: **{days if days is not None else 'unavailable'} days**. "
                f"Next action: **{next_action or 'unavailable'}**."
            )

        scores = facts.get("assessment_scores") or []
        if "assessment" in q or "quiz" in q or "score" in q:
            if not scores:
                return f"No assessment scores are stored yet. Next action: **{next_action or 'unavailable'}**."
            lines = [f"• {a.get('skill_name')}: {a.get('score')}% ({'passed' if a.get('passed') else 'not passed'})" for a in scores[-5:]]
            return "Your stored Ampora assessment results:\n\n" + "\n".join(lines)

        return (
            f"Hi {name} — readiness for **{goal}** is **{readiness if readiness is not None else 'unavailable'}%**. "
            f"{'Computed next action: **' + next_action + '**.' if next_action else 'Complete onboarding so Ampora can compute a next action.'}"
        )


ai_service = AIService()
