import json
from pathlib import Path
from typing import Dict, List, Set, Tuple

DATA_DIR = Path(__file__).resolve().parent.parent / "data"

class PrerequisiteService:
    def __init__(self):
        self.prereq_graph: Dict[str, List[str]] = {}
        self._load_prerequisites()

    def _load_prerequisites(self):
        prereq_file = DATA_DIR / "prerequisites.json"
        if prereq_file.exists():
            with open(prereq_file, "r", encoding="utf-8") as f:
                data = json.load(f)
                for item in data:
                    self.prereq_graph[item["skill_id"]] = item.get("prerequisites", [])

    def get_prerequisites(self, skill_id: str) -> List[str]:
        return self.prereq_graph.get(skill_id, [])

    def are_prerequisites_met(self, skill_id: str, user_proficiencies: Dict[str, float], threshold: float = 0.65) -> Tuple[bool, List[str]]:
        prereqs = self.get_prerequisites(skill_id)
        if not prereqs:
            return True, []
        
        missing = []
        for p in prereqs:
            prof = user_proficiencies.get(p, 0.0)
            if prof < threshold:
                missing.append(p)
        
        return len(missing) == 0, missing

    def topological_sort_skills(self, skill_ids: List[str]) -> List[str]:
        """
        Sorts skills in topological order based on prerequisite dependencies.
        Ensures foundational skills always appear before dependent skills.
        """
        skill_set = set(skill_ids)
        in_degree = {s: 0 for s in skill_set}
        adj_list = {s: [] for s in skill_set}

        for s in skill_set:
            prereqs = self.get_prerequisites(s)
            for p in prereqs:
                if p in skill_set:
                    adj_list[p].append(s)
                    in_degree[s] += 1

        # Queue nodes with in_degree 0
        queue = [s for s in skill_set if in_degree[s] == 0]
        sorted_order = []

        while queue:
            node = queue.pop(0)
            sorted_order.append(node)

            for neighbor in adj_list[node]:
                in_degree[neighbor] -= 1
                if in_degree[neighbor] == 0:
                    queue.append(neighbor)

        # In case of remaining nodes with unresolvable cycles, append them at the end
        for s in skill_set:
            if s not in sorted_order:
                sorted_order.append(s)

        return sorted_order

    def find_newly_unlocked_skills(self, completed_skill_id: str, user_proficiencies: Dict[str, float], target_skills: List[str]) -> List[str]:
        """
        Finds all skills in target_skills that become unlocked after completing completed_skill_id.
        """
        newly_unlocked = []
        # Update user proficiencies virtually with the completed skill
        updated_prof = user_proficiencies.copy()
        updated_prof[completed_skill_id] = 1.0

        for skill in target_skills:
            if skill == completed_skill_id:
                continue
            # Was it previously locked?
            prev_met, _ = self.are_prerequisites_met(skill, user_proficiencies)
            # Is it now met?
            now_met, _ = self.are_prerequisites_met(skill, updated_prof)
            if not prev_met and now_met:
                newly_unlocked.append(skill)

        return newly_unlocked

prerequisite_service = PrerequisiteService()
