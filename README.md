# 🚀 Ampora — Your Path finder
### *AI-Powered Personalized Learning Path & Career Roadmap Engine*

[![HCL AMPlified AI Challenge](https://img.shields.io/badge/HCL_AMPlified-AI_Challenge_2026-blue.svg?style=for-the-badge&logo=hcl)](https://github.com/Sarvesh-0206/Ampora_HCLAMPlified)
[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-success.svg?style=for-the-badge&logo=vercel)](https://ampora-hclam-plified-h6s6.vercel.app/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19.0-61DAFB.svg?style=for-the-badge&logo=react)](https://react.dev/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-v4-38B2AC.svg?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-2.0_Flash-4285F4.svg?style=for-the-badge&logo=google)](https://deepmind.google/technologies/gemini/)

---

## 🌐 Live Application & Submission Links

- **🌟 Live Hosted Web App**: [https://ampora-hclam-plified-h6s6.vercel.app](https://ampora-hclam-plified-h6s6.vercel.app)
- **💻 Source Code Repository**: [https://github.com/Sarvesh-0206/Ampora_HCLAMPlified](https://github.com/Sarvesh-0206/Ampora_HCLAMPlified)
- **🔐 Direct Sign In / Sign Up**: [https://ampora-hclam-plified-h6s6.vercel.app/login](https://ampora-hclam-plified-h6s6.vercel.app/login)
- **📊 Live Dashboard**: [https://ampora-hclam-plified-h6s6.vercel.app/dashboard](https://ampora-hclam-plified-h6s6.vercel.app/dashboard)

---

## 📌 Executive Summary

**Ampora** solves online course overload and fragmented learning paths by answering one fundamental question:
> *"Given what I currently know, the tech career role I want to achieve, how I prefer to learn, and my daily schedule — what exact milestone should I learn next, and why?"*

Instead of static, generic course playlists, **Ampora** constructs a dynamic **Directed Acyclic Graph (DAG)** of skills, continuously calculates a real-time **Career Readiness Score (0–100%)**, dynamically unblocks learning bottlenecks through **Adaptive Diagnostic Quizzes**, and provides a multi-turn **Google Gemini 2.0 AI Learning Mentor**.

---

## 🏆 Alignment with HCL AMPlified Judging Criteria

| Criterion | Weight | How Ampora Meets & Exceeds Requirements |
| :--- | :---: | :--- |
| **Problem Understanding & Solution Design** | **20%** | Solves cognitive fatigue in online learning through algorithmic prerequisite sequencing (DAG), preventing learners from taking advanced topics without necessary foundations. |
| **Functionality & Feature Completeness** | **25%** | Complete full-stack system featuring: Interactive Dashboard, DAG Roadmap visualizer, Skill Matrix, Curated Free Courses, Capstone Projects, Diagnostic Quiz Runner with dynamic unlocking, "What-If" Cross-Career Simulator, and Persistent AI Chatbot. |
| **AI/ML Implementation** | **20%** | **Multi-Objective 5-Factor Recommendation Engine** ($0.30 \cdot S_{\text{goal}} + 0.25 \cdot S_{\text{gap}} + 0.20 \cdot S_{\text{prereq}} + 0.15 \cdot S_{\text{diff}} + 0.10 \cdot S_{\text{pref}}$) combined with **Google Gemini 2.0 LLM** grounding. |
| **Innovation & Creativity** | **15%** | **Dynamic Next-Best-Action Engine**, **Daily Study Time Pacing Optimizer** (calculates exact completion dates), and **"What-If" Career Simulator** to test skill portability across target roles. |
| **User Experience & Interface** | **10%** | High-performance modern SaaS design with responsive UI, Glassmorphism, animated milestone status badges, celebratory confetti upon passing assessments, and zero latency. |
| **Performance & Code Quality** | **10%** | TypeScript codebase, modular API architecture, resilient serverless state hydration, and comprehensive end-to-end test coverage. |

---

## 🧠 Core Algorithmic & AI Architecture

### 1. Directed Acyclic Graph (DAG) Prerequisite Engine
- Enforces strict topological sorting across 50+ technical competencies.
- Ensures nodes are marked `LOCKED` until all upstream dependency proficiencies reach $\ge 65\%$.

### 2. Multi-Factor Recommendation Formula
Every course and milestone is ranked using a 5-variable objective function:
$$\text{Score} = (0.30 \cdot S_{\text{goal}}) + (0.25 \cdot S_{\text{gap}}) + (0.20 \cdot S_{\text{prereq}}) + (0.15 \cdot S_{\text{diff}}) + (0.10 \cdot S_{\text{pref}})$$

### 3. Real-Time Career Readiness Metric
Calculates target career readiness weighted across essential skills:
$$\text{Readiness Score} = \sum_{i=1}^{n} \min\left(1.0, \frac{\text{Proficiency}_i}{\text{Required}_i}\right) \times \text{Weight}_i \times 100$$

### 4. Pathfinder AI Mentor (Google Gemini 2.0 LLM)
- Context-aware technical tutor grounded in the user's active milestone, completed quizzes, and target career path.
- Retains multi-turn conversation memory with persistent user storage.

---

## 🛠️ Tech Stack

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, Lucide Icons, Canvas Confetti.
- **Backend & Serverless API**: Node.js, Express, TypeScript (`tsx`), JSON Web Tokens (JWT), RESTful Architecture.
- **AI & LLM Services**: Google Gemini 2.0 Flash / Pro API, Groq AI engine.
- **Authentication & Database**: Firebase Authentication (Google OAuth + Email/Password), Cloud Firestore, resilient in-memory & file-based storage.
- **Deployment & Hosting**: Vercel Global Edge Network with CI/CD GitHub Integration.

---

## ⚡ Quick Start: Running Locally

### Prerequisites
- **Node.js**: v18.0 or higher
- **npm**: v9.0 or higher

### Installation & Launch

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Sarvesh-0206/Ampora_HCLAMPlified.git
   cd Ampora_HCLAMPlified
   ```

2. **Install dependencies:**
   ```bash
   npm install
   npm --prefix frontend install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```

4. **Access the application:**
   - 💻 **Frontend Web App**: `http://localhost:3000`
   - 🚀 **Backend API Server**: `http://localhost:5000`

---

## 📁 Repository Directory Structure

```text
Ampora_HCLAMPlified/
├── api/                          # Vercel Serverless Function entry point
│   └── index.ts
│
├── frontend/                     # React + TypeScript + Vite Single Page Application
│   ├── public/                   # Favicons, Web Manifest, Assets
│   ├── src/
│   │   ├── components/           # UI Components (Navbar, Sidebar, RoadmapDAG,
│   │   │                         # NextBestActionCard, QuizModal, NodeDetailDrawer,
│   │   │                         # SkillGapChart, AICoachDrawer, FeedbackModal)
│   │   ├── pages/                # Pages (LandingPage, AuthPage, DashboardPage,
│   │   │                         # RoadmapPage, SkillsPage, CoursesPage, ProjectsPage,
│   │   │                         # AssessmentsPage, WhatIfPage, AICoachPage, ProfilePage)
│   │   ├── services/             # API Client, Firebase Authentication & Firestore
│   │   ├── types/                # Strict TypeScript domain interfaces
│   │   ├── App.tsx               # Main Router
│   │   └── main.tsx
│   └── vite.config.ts
│
├── server/                       # Express Fullstack Server & Core Recommendation Engine
│   ├── data/                     # Verified Knowledge Base (50+ skills, 100+ courses, quizzes)
│   │   ├── assessments.json
│   │   ├── career_goals.json
│   │   ├── courses.json
│   │   ├── prerequisites.json
│   │   ├── projects.json
│   │   └── skills.json
│   └── index.ts                  # REST API, DAG Engine, AI Mentor Service & JWT Auth
│
├── backend/                      # Python FastAPI Alternative Microservice
│   ├── data/
│   ├── database/
│   ├── schemas/
│   └── services/
│
├── vercel.json                   # Vercel Serverless routing & bundle configuration
├── package.json                  # Root scripts and workspace dependencies
└── README.md                     # Project documentation & evaluation guide
```

---

## 👥 Team & Submission Information

- **Project Name**: Ampora — Your Path finder
- **Competition**: HCL AMPlified AI Challenge 2026
- **Repository**: [https://github.com/Sarvesh-0206/Ampora_HCLAMPlified](https://github.com/Sarvesh-0206/Ampora_HCLAMPlified)
- **Live URL**: [https://ampora-hclam-plified-h6s6.vercel.app](https://ampora-hclam-plified-h6s6.vercel.app)
