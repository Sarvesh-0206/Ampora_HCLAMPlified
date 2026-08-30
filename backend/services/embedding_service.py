import math
import re
from typing import List, Dict, Any, Tuple
from sqlalchemy.orm import Session
from database.models import Course, Project
from config import settings

class EmbeddingService:
    def __init__(self):
        self.stop_words = {
            "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are",
            "as", "at", "be", "because", "been", "before", "being", "below", "between", "both", "but",
            "by", "could", "did", "do", "does", "doing", "down", "during", "each", "few", "for", "from",
            "further", "had", "has", "have", "having", "he", "her", "here", "hers", "herself", "him",
            "himself", "his", "how", "i", "if", "in", "into", "is", "it", "its", "itself", "just", "me",
            "more", "most", "my", "myself", "no", "nor", "not", "now", "of", "off", "on", "once", "only",
            "or", "other", "our", "ours", "ourselves", "out", "over", "own", "same", "she", "should", "so",
            "some", "such", "than", "that", "the", "their", "theirs", "them", "themselves", "then", "there",
            "these", "they", "this", "those", "through", "to", "too", "under", "until", "up", "very", "was",
            "we", "were", "what", "when", "where", "which", "while", "who", "whom", "why", "with", "would",
            "you", "your", "yours", "yourself", "yourselves"
        }

    def _tokenize(self, text: str) -> List[str]:
        words = re.findall(r'\b[a-zA-Z0-9_\-#\.]+\b', text.lower())
        return [w for w in words if w not in self.stop_words and len(w) > 1]

    def _compute_tf_idf_vector(self, text: str, vocabulary: Dict[str, int], idf: Dict[str, float]) -> List[float]:
        tokens = self._tokenize(text)
        if not tokens:
            return [0.0] * len(vocabulary)
        
        tf: Dict[str, int] = {}
        for token in tokens:
            tf[token] = tf.get(token, 0) + 1
        
        vec = [0.0] * len(vocabulary)
        for token, count in tf.items():
            if token in vocabulary:
                idx = vocabulary[token]
                term_freq = count / len(tokens)
                vec[idx] = term_freq * idf.get(token, 1.0)
        
        # L2 Normalization
        norm = math.sqrt(sum(x * x for x in vec))
        if norm > 0:
            vec = [x / norm for x in vec]
        return vec

    def _cosine_similarity(self, vec_a: List[float], vec_b: List[float]) -> float:
        dot_product = sum(a * b for a, b in zip(vec_a, vec_b))
        return max(0.0, min(1.0, dot_product))

    def semantic_search_courses(self, db: Session, query: str, top_k: int = 6) -> List[Tuple[Course, float]]:
        courses = db.query(Course).all()
        if not courses:
            return []
        
        # Build Corpus
        corpus = [f"{c.title} {c.skill_id} {c.description} {c.learning_type} {c.source} {c.difficulty}" for c in courses]
        all_tokens = []
        for doc in corpus:
            all_tokens.extend(self._tokenize(doc))
        
        vocab_list = sorted(list(set(all_tokens)))
        vocabulary = {word: i for i, word in enumerate(vocab_list)}
        
        # Compute IDF
        num_docs = len(corpus)
        idf = {}
        for word in vocabulary:
            doc_count = sum(1 for doc in corpus if word in self._tokenize(doc))
            idf[word] = math.log((num_docs + 1) / (doc_count + 1)) + 1.0

        doc_vectors = [self._compute_tf_idf_vector(doc, vocabulary, idf) for doc in corpus]
        query_vector = self._compute_tf_idf_vector(query, vocabulary, idf)

        scored = []
        for course, vec in zip(courses, doc_vectors):
            score = self._cosine_similarity(query_vector, vec)
            scored.append((course, round(score, 4)))

        scored.sort(key=lambda x: x[1], reverse=True)
        return scored[:top_k]

    def semantic_search_projects(self, db: Session, query: str, top_k: int = 5) -> List[Tuple[Project, float]]:
        projects = db.query(Project).all()
        if not projects:
            return []
        
        corpus = [f"{p.title} {p.skill_id} {p.description} {p.difficulty} {' '.join(p.deliverables or [])}" for p in projects]
        all_tokens = []
        for doc in corpus:
            all_tokens.extend(self._tokenize(doc))
        
        vocab_list = sorted(list(set(all_tokens)))
        vocabulary = {word: i for i, word in enumerate(vocab_list)}
        
        num_docs = len(corpus)
        idf = {}
        for word in vocabulary:
            doc_count = sum(1 for doc in corpus if word in self._tokenize(doc))
            idf[word] = math.log((num_docs + 1) / (doc_count + 1)) + 1.0

        doc_vectors = [self._compute_tf_idf_vector(doc, vocabulary, idf) for doc in corpus]
        query_vector = self._compute_tf_idf_vector(query, vocabulary, idf)

        scored = []
        for project, vec in zip(projects, doc_vectors):
            score = self._cosine_similarity(query_vector, vec)
            scored.append((project, round(score, 4)))

        scored.sort(key=lambda x: x[1], reverse=True)
        return scored[:top_k]

embedding_service = EmbeddingService()
