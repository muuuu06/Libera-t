from typing import Optional
from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel, Field
import psycopg
from backend.db import get_connection

router = APIRouter(prefix="/confessions", tags=["Confesiones"])


class ConfessionCreate(BaseModel):
    user_id: Optional[int] = None
    tiempo_relativo: str = Field(default="ahora", max_length=50)
    tema: str = Field(default="General", max_length=80)
    categoria: str = Field(default="Desahogo", max_length=80)
    titulo: str = Field(..., min_length=2, max_length=160)
    extracto: Optional[str] = None
    contenido: str = Field(..., min_length=5)
    cluster_id: int = 0
    risk_flag: bool = False


@router.get("")
def list_confessions(
    tema: Optional[str] = Query(default=None),
    cluster_id: Optional[int] = Query(default=None),
):
    query = """
        SELECT id, user_id, tiempo_relativo, tema, categoria, titulo,
               extracto, contenido, cluster_id, risk_flag, created_at
        FROM public.confessions
        WHERE 1=1
    """
    params = []

    if tema:
        query += " AND tema = %s"
        params.append(tema.strip())

    if cluster_id is not None:
        query += " AND cluster_id = %s"
        params.append(cluster_id)

    query += " ORDER BY created_at DESC, id DESC;"

    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(query, params)
                rows = cur.fetchall()
        return {"confessions": rows}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error al obtener confesiones: {exc}")


@router.get("/{confession_id}")
def get_confession(confession_id: int):
    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id, user_id, tiempo_relativo, tema, categoria, titulo,
                           extracto, contenido, cluster_id, risk_flag, created_at
                    FROM public.confessions
                    WHERE id = %s;
                    """,
                    (confession_id,),
                )
                confession = cur.fetchone()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error al consultar confesión: {exc}")

    if not confession:
        raise HTTPException(status_code=404, detail="Confesión no encontrada")

    return {"confession": confession}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_confession(payload: ConfessionCreate):
    clean_title = payload.titulo.strip()
    clean_content = payload.contenido.strip()
    extracto = payload.extracto.strip() if payload.extracto else (
        clean_content[:140] + ("..." if len(clean_content) > 140 else "")
    )

    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                if payload.user_id is not None:
                    cur.execute("SELECT id FROM public.users WHERE id = %s;", (payload.user_id,))
                    if not cur.fetchone():
                        raise HTTPException(status_code=404, detail="El user_id indicado no existe")

                cur.execute(
                    """
                    INSERT INTO public.confessions (
                        user_id, tiempo_relativo, tema, categoria,
                        titulo, extracto, contenido, cluster_id, risk_flag
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                    RETURNING id, user_id, tiempo_relativo, tema, categoria,
                              titulo, extracto, contenido, cluster_id, risk_flag, created_at;
                    """,
                    (
                        payload.user_id,
                        payload.tiempo_relativo.strip(),
                        payload.tema.strip(),
                        payload.categoria.strip(),
                        clean_title,
                        extracto,
                        clean_content,
                        payload.cluster_id,
                        payload.risk_flag,
                    ),
                )
                created = cur.fetchone()
            conn.commit()
        return {"message": "Confesión publicada con éxito", "confession": created}
    except HTTPException:
        raise
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(status_code=400, detail="Referencia de usuario inválida")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error al crear confesión: {exc}")