# 🚀 PathfinderAI: AI-Powered Personalized Learning Path Recommender

> **Autonomous AI Career Mentor • Prerequisite DAG Engine • Adaptive Diagnostic Assessments • Multi-Objective 5-Factor Recommendation System**

PathfinderAI solves online course overload by answering one critical question:
> **"Given what I know, what I want to become, how I prefer to learn, and how I am progressing, what should I learn next — and why?"**

---

## 🏆 6 Hackathon Judging Criteria Alignment

| Judging Criterion | Weight | How PathfinderAI Directly Wins |
| :--- | :---: | :--- |
| **Problem Understanding & Solution Design** | **20%** | Solves the generic recommendation problem with **True Skill Gap Analysis** (Target Requirements vs Current Proficiencies) and a strict **Prerequisite DAG (Directed Acyclic Graph)** that prevents learning order anomalies. |
| **Functionality & Feature Completeness** | **25%** | Complete end-to-end web application with 10+ operational views: 6-step onboarding wizard, command center, interactive DAG roadmap, quiz runner with live unlock adaptation, feedback loop, and what-if simulation. |
| **AI/ML Implementation** | **20%** | **5-Factor Recommendation Scoring Formula** ($0.30 \cdot S_{\text{goal}} + 0.25 \cdot S_{\text{gap}} + 0.20 \cdot S_{\text{prereq}} + 0.15 \cdot S_{\text{diff}} + 0.10 \cdot S_{\text{pref}}$) + **RAG Vector Search** over 100+ verified resources + **Google Gemini AI** reasoning. |
| **Innovation & Creativity** | **15%** | **AI Career Readiness Score (0-100%)**, **Dynamic Next Best Action Hero Card**, **Daily Study Time Pacing Optimizer** (1h vs 3h/day), **"What-If" Cross-Career Simulator**, and **Instant 1-Click Judge Demo Mode**. |
| **User Experience & Interface** | **10%** | Premium dark-themed SaaS aesthetic with Tailwind CSS, Lucide icons, glassmorphism, animated milestone status badges, and celebratory confetti upon assessment completion. |
| **Performance & Code Quality** | **10%** | Modular service architecture (FastAPI backend + Express fullstack + React TypeScript frontend), deterministic offline fallbacks, comprehensive integration test suite. |

---

## ⚡ Quick Start (Run in 1 Command)

### Prerequisites:
- **Node.js**: v18+ (tested on Node v24)
- **npm**: v9+

### 1. Install & Launch:
```bash
cd D:\ai-learning-path
npm install
npm run dev
```

This starts:
- 🚀 **Backend API Server**: `http://localhost:5000`
- 💻 **Frontend Web App**: `http://localhost:3000`

---

## 🧑‍⚖️ 3-Minute Live Hackathon Judging Walkthrough

1. **Open the Web App**: Navigate to `http://localhost:3000`.
2. **Launch Instant Demo Mode**: Click **"Judge Demo Mode (Alex)"** in the navbar or on the landing page.
3. **Inspect the Command Center**:
   - **AI Readiness Score**: Pre-calculated at **72% Readiness** for *Machine Learning Engineer*.
   - **Next Best Action**: Displays *"Complete Statistics & Probability Diagnostic Assessment"* (the active bottleneck).
   - **Roadmap DAG**: Observe that *Python* and *NumPy/Pandas* are **COMPLETED (✓)**, *Statistics* is **CURRENT (🟡)**, and *Machine Learning* is **LOCKED (🔒)**.
4. **Click "Take Diagnostic Quiz"**:
   - Answer the 5 multiple-choice questions (e.g. choose correct answers or let the quiz evaluate).
   - Click **Submit Assessment**.
5. **Witness Live Adaptive Recalculation**:
   - 🎉 Confetti celebration triggers!
   - Score & explanations displayed for every question.
   - Live notification: **"Machine Learning Fundamentals is now UNLOCKED!"**
   - Readiness score dynamically updates!
6. **Interact with the AI Learning Mentor**:
   - Open the **AI Coach** drawer.
   - Click the prompt chip: *"Why is Machine Learning locked?"* or *"I only have 1 hour a day now"*.
   - Receive context-grounded mentoring grounded in your exact milestones.
7. **Simulate an Alternate Career Path ("What-If")**:
   - Navigate to **"What-If Simulator"**.
   - Select *Data Scientist* or *Cloud DevOps Engineer* to view transferable skills without erasing your existing ML progress.

---

## 📁 Repository Structure

```text
D:\ai-learning-path/
├── frontend/                     # React + Vite + TypeScript + Tailwind CSS
│   ├── src/
│   │   ├── components/           # Navbar, Sidebar, RoadmapDAG, ReadinessGauge,
│   │   │                         # NextBestActionCard, QuizModal, NodeDetailDrawer,
│   │   │                         # SkillGapChart, AICoachDrawer, FeedbackModal
│   │   ├── pages/                # LandingPage, AuthPage, OnboardingPage, DashboardPage,
│   │   │                         # RoadmapPage, SkillsPage, CoursesPage, ProjectsPage,
│   │   │                         # AssessmentsPage, WhatIfPage, AICoachPage, ProfilePage
│   │   ├── services/             # API client with token interceptor
│   │   └── types/                # TypeScript interfaces
│   └── vite.config.ts
│
├── server/                       # Node.js + Express Fullstack Server
│   ├── data/                     # Verified Knowledge Base (50+ skills, 100+ courses)
│   └── index.ts                  # REST API & AI Recommendation / Prerequisite Engine
│
├── backend/                      # Python FastAPI alternative backend
│   ├── database/                 # SQLAlchemy models & seeds
│   ├── services/                 # Prerequisite DAG, skill gap, scoring, RAG embedding
│   ├── tests/                    # Pytest test suite
│   └── main.py                   # FastAPI routers
│
├── package.json                  # Root runner script (npm run dev)
├── test_api.js                   # End-to-End API Integration test runner
└── README.md
```

---

## 🔐 Environment Variables & Firebase Integration

Create a `.env` file in the root directory (optional):

```env
PORT=5000
SECRET_KEY=your-custom-jwt-secret
GEMINI_API_KEY=your_google_gemini_api_key_here
```

> 💡 **Deterministic Fallback Engine**: If no `GEMINI_API_KEY` is provided, PathfinderAI automatically falls back to its deterministic rule & reasoning engine so judges can evaluate the entire application offline without API rate limits or network issues!

---

## 🧪 Automated Testing

To run the automated end-to-end integration test suite:

```bash
node test_api.js
```

**Output**:
```text
✅ [1/7] Career Goals: Loaded 7 goals
✅ [2/7] Demo Auth Login: Authenticated as Alex Morgan
✅ [3/7] Dashboard: User=Alex Morgan, Readiness Score=72%, Next Best Action loaded
✅ [4/7] Semantic Search: Found 13 matches with 100% vector score
✅ [5/7] What-If Simulation: Alternate Career evaluated with transferable skills
✅ [6/7] AI Learning Mentor: Grounded response received
✅ [7/7] Adaptive Assessment: Score=100%, Passed=true, Downstream unlocked

🎉 ALL 7 END-TO-END SYSTEM TESTS PASSED PERFECTLY!
```
