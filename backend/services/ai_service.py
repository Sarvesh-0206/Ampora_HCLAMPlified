import json
import os
from typing import Dict, List, Any, Optional
from config import settings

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
        """
        Generates an intelligent explanation for why a specific resource is recommended.
        """
        if self.client:
            try:
                prompt = f"""
                You are a senior AI Learning Mentor. Explain concisely why '{resource_title}' for skill '{skill_name}' 
                is recommended to a learner working toward becoming a '{career_goal}'.
                Learner status:
                - Current proficiency: {int(user_proficiency * 100)}%
                - Target proficiency: {int(required_proficiency * 100)}%
                - Prerequisites: {', '.join(prerequisites) if prerequisites else 'None'}
                
                Provide 2-3 concise bullet points formatted in markdown explaining:
                1. Goal relevance
                2. Gap closure
                3. Prerequisite alignment
                """
                response = self.client.models.generate_content(
                    model="gemini-2.5-flash",
                    contents=prompt
                )
                if response and response.text:
                    return response.text.strip()
            except Exception as e:
                print(f"Gemini API error, falling back to deterministic explanation: {e}")

        # Deterministic fallback
        gap_pct = max(0, int((required_proficiency - user_proficiency) * 100))
        prereq_str = "All foundational prerequisites are met." if not prerequisites else f"Builds directly on prerequisite knowledge ({', '.join(prerequisites)})."
        return (
            f"• **Goal Relevance**: Essential milestone for **{career_goal}**.\n"
            f"• **Skill Gap**: Closes your active **{gap_pct}% proficiency gap** in {skill_name}.\n"
            f"• **Prerequisite Alignment**: {prereq_str}"
        )

    def chat_mentor(
        self,
        user_message: str,
        user_name: str,
        goal_title: str,
        readiness_score: float,
        current_milestone: str,
        next_action: str,
        skills_summary: Dict[str, float],
        chat_history: List[Dict[str, str]]
    ) -> Dict[str, Any]:
        """
        Context-aware conversational assistant grounded in the learner's actual profile.
        """
        # Formulate grounded context
        skills_str = ", ".join([f"{k}: {int(v*100)}%" for k, v in list(skills_summary.items())[:8]])
        
        system_prompt = f"""
        You are 'Antigravity AI Coach', a world-class personalized AI Career Mentor for tech careers.
        You are speaking with {user_name or 'the learner'}.
        
        Learner Context:
        - Career Goal: {goal_title}
        - Current AI Career Readiness Score: {readiness_score}%
        - Current Active Milestone: {current_milestone}
        - Next Best Action: {next_action}
        - Key Skill Proficiencies: {skills_str}
        
        Rules:
        - Always provide encouraging, deeply actionable, and highly specific advice.
        - Ground your response in their actual current milestone ({current_milestone}) and skill gaps.
        - If they ask why something is locked, explain the prerequisite dependencies clearly.
        - If they mention study time (e.g. 1 hr/day), tell them how pacing adapts.
        - Keep answers structured with bullet points where appropriate.
        """

        if self.client:
            try:
                # Format conversation history
                contents = []
                contents.append({"role": "user", "parts": [{"text": f"System Context:\n{system_prompt}\n\nPlease respond to future user prompts as the mentor."}]})
                contents.append({"role": "model", "parts": [{"text": f"Understood! I am ready to mentor {user_name} on their path to becoming a {goal_title}."}]})

                for msg in chat_history[-6:]:
                    r = "user" if msg["role"] == "user" else "model"
                    contents.append({"role": r, "parts": [{"text": msg["content"]}]})
                
                contents.append({"role": "user", "parts": [{"text": user_message}]})

                response = self.client.models.generate_content(
                    model="gemini-2.5-flash",
                    contents=contents
                )
                if response and response.text:
                    suggested_actions = [
                        "What should I learn next?",
                        f"Why is {current_milestone} important?",
                        "Give me a hands-on project",
                        "How long will my roadmap take?"
                    ]
                    return {
                        "content": response.text.strip(),
                        "suggested_actions": suggested_actions
                    }
            except Exception as e:
                print(f"Gemini API chat error, using deterministic mentor logic: {e}")

        # Deterministic Grounded Mentor Logic
        msg_lower = user_message.lower()
        response_text = ""
        suggested = [
            "What should I learn next?",
            f"Take the {current_milestone} assessment",
            "I only have 1 hour a day",
            "What if I choose Data Science instead?"
        ]

        if "why" in msg_lower and ("locked" in msg_lower or "prerequisite" in msg_lower or "statistics" in msg_lower):
            response_text = (
                f"Great question! Advanced modules like **Machine Learning** or **Deep Learning** require a solid mathematical bedrock in **{current_milestone}**.\n\n"
                f"Specifically, Machine Learning algorithms rely on probability distributions, hypothesis testing, and matrix calculus to evaluate loss gradients. "
                f"Completing your **{current_milestone}** milestone or scoring ≥70% on its assessment will immediately unlock Machine Learning!"
            )
        elif "hour" in msg_lower or "time" in msg_lower or "schedule" in msg_lower:
            response_text = (
                f"I've adjusted your roadmap schedule! At your available study pace, your total remaining learning path is estimated at **{int(120 / max(1, readiness_score/50))} days**.\n\n"
                f"💡 **Tip:** Consistency trumps binge learning. 1 focused hour of hands-on code per day is enough to unlock the next 2 milestones within 3 weeks!"
            )
        elif "project" in msg_lower:
            response_text = (
                f"For your current stage in **{current_milestone}**, I recommend building the **A/B Testing & Hypothesis Analysis Portfolio Project**.\n\n"
                f"• **Objective**: Formulate null hypotheses on conversion data and run two-tailed z-tests.\n"
                f"• **Deliverable**: A polished Jupyter Notebook with confidence intervals and visual distribution plots."
            )
        elif "next" in msg_lower or "action" in msg_lower:
            response_text = (
                f"Your **Next Best Action** is: **{next_action}**.\n\n"
                f"• **Target**: {current_milestone}\n"
                f"• **Current Readiness**: {readiness_score}%\n"
                f"• **Impact**: Finishing this will unlock downstream machine learning pipelines."
            )
        else:
            response_text = (
                f"Hello {user_name}! As your AI Learning Mentor for **{goal_title}**, I'm tracking your progress.\n\n"
                f"You currently have an **AI Career Readiness Score of {readiness_score}%**. Your primary bottleneck is **{current_milestone}**. "
                f"I recommend tackling **{next_action}** to unlock the next level of your roadmap. What would you like to explore?"
            )

        return {
            "content": response_text,
            "suggested_actions": suggested
        }

ai_service = AIService()
