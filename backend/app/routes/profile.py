from fastapi import APIRouter

router = APIRouter()


@router.get("/")
def get_profile() -> dict[str, str]:
    return {"message": "Profile endpoints are scaffolded for upcoming phases."}
