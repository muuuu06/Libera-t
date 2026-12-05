from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field
import psycopg
import bcrypt
from backend.db import get_connection
router = APIRouter(tags=["Autenticación"])


class AuthRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=4, max_length=128)


def hash_password(plain_password: str) -> str:
    return bcrypt.hashpw(plain_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))


@router.post("/registro", status_code=status.HTTP_201_CREATED)
def register_user(payload: AuthRequest):
    clean_username = payload.username.strip()
    if not clean_username:
        raise HTTPException(status_code=400, detail="El nombre de usuario no puede estar vacío")

    pw_hash = hash_password(payload.password)

    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO public.users (username, password_hash)
                    VALUES (%s, %s)
                    RETURNING id, username, created_at;
                    """,
                    (clean_username, pw_hash),
                )
                new_user = cur.fetchone()
            conn.commit()
        return {"message": "Usuario registrado con éxito", "user": new_user}
    except psycopg.errors.UniqueViolation:
        raise HTTPException(status_code=409, detail="Ese nombre de usuario ya existe")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error al registrar: {exc}")


@router.post("/login")
def login_user(payload: AuthRequest):
    clean_username = payload.username.strip()

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, username, password_hash, created_at
                FROM public.users
                WHERE username = %s;
                """,
                (clean_username,),
            )
            user = cur.fetchone()

    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Usuario o contraseña incorrectos")

    return {
        "message": "Inicio de sesión exitoso",
        "user": {
            "id": user["id"],
            "username": user["username"],
            "created_at": user["created_at"],
        },
    }