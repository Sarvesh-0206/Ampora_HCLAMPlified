class EmbeddingService:
    """Lightweight placeholder for semantic retrieval in Phase 1."""

    @staticmethod
    def relevance_score(text: str, query_terms: list[str]) -> int:
        lowered = text.lower()
        return sum(1 for term in query_terms if term.lower() in lowered)
