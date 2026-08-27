from fastapi import APIRouter

router = APIRouter()


@router.post("/register")
def register() -> dict[str, str]:
    return {"message": "Auth endpoints are scaffolded for upcoming phases."}


@router.post("/login")
def login() -> dict[str, str]:
    return {"message": "Auth endpoints are scaffolded for upcoming phases."}
