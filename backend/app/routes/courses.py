from fastapi import APIRouter

router = APIRouter()


@router.get("/")
def list_courses() -> dict[str, str]:
    return {"message": "Course endpoints are scaffolded for upcoming phases."}
