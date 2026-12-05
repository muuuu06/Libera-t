from typing import Optional
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field
import psycopg
from backend.db import get_connection

router = APIRouter(prefix="/confessions/{confession_id}/comments", tags=["Comentarios"])


class CommentCreate(BaseModel):
    user_id: Optional[int] = None
    contenido: str = Field(..., min_length=1, max_length=2000)
    toxicity_score: float = Field(default=0.0, ge=0.0, le=1.0)
    is_hidden: bool = False
    category: str = Field(default="neutro", max_length=80)
    cluster_id: int = 0


@router.get("")
def list_comments(confession_id: int, include_hidden: bool = False):
    query = """
        SELECT id, confession_id, user_id, contenido, toxicity_score,
               is_hidden, category, cluster_id, created_at
        FROM public.comments
        WHERE confession_id = %s
    """
    params = [confession_id]

    if not include_hidden:
        query += " AND is_hidden = FALSE"

    query += " ORDER BY created_at ASC, id ASC;"

    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT id FROM public.confessions WHERE id = %s;", (confession_id,))
                if not cur.fetchone():
                    raise HTTPException(status_code=404, detail="La confesión no existe")

                cur.execute(query, params)
                rows = cur.fetchall()
        return {"comments": rows}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error al listar comentarios: {exc}")


@router.post("", status_code=status.HTTP_201_CREATED)
def create_comment(confession_id: int, payload: CommentCreate):
    clean_content = payload.contenido.strip()
    if not clean_content:
        raise HTTPException(status_code=400, detail="El comentario no puede estar vacío")

    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT id FROM public.confessions WHERE id = %s;", (confession_id,))
                if not cur.fetchone():
                    raise HTTPException(status_code=404, detail="La confesión no existe")

                if payload.user_id is not None:
                    cur.execute("SELECT id FROM public.users WHERE id = %s;", (payload.user_id,))
                    if not cur.fetchone():
                        raise HTTPException(status_code=404, detail="El user_id indicado no existe")

                cur.execute(
                    """
                    INSERT INTO public.comments (
                        confession_id, user_id, contenido, toxicity_score,
                        is_hidden, category, cluster_id
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    RETURNING id, confession_id, user_id, contenido, toxicity_score,
                              is_hidden, category, cluster_id, created_at;
                    """,
                    (
                        confession_id,
                        payload.user_id,
                        clean_content,
                        payload.toxicity_score,
                        payload.is_hidden,
                        payload.category.strip(),
                        payload.cluster_id,
                    ),
                )
                comment = cur.fetchone()
            conn.commit()
        return {"message": "Comentario agregado con éxito", "comment": comment}
    except HTTPException:
        raise
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(status_code=400, detail="Referencia inválida en confesión o usuario")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error al crear comentario: {exc}")