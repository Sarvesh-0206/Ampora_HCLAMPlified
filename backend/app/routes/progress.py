from fastapi import APIRouter

router = APIRouter()


@router.get("/")
def get_progress() -> dict[str, str]:
    return {"message": "Progress endpoints are scaffolded for upcoming phases."}
