from __future__ import annotations

import hashlib
import hmac
import logging
import os
import sqlite3
from contextlib import closing
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from jose import JWTError, jwt
from pydantic import BaseModel, ConfigDict, EmailStr, Field


BASE_DIR = Path(__file__).resolve().parent
DATABASE_PATH = BASE_DIR / "todos.db"
LOG_PATH = BASE_DIR.parent / "app.log"
SECRET_KEY = os.getenv("SECRET_KEY", "development-secret-key-change-me")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60
ALLOWED_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"]

logging.basicConfig(
    filename=LOG_PATH,
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("todo-api")

app = FastAPI(title="Competency Todo API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class RegisterPayload(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)


class LoginPayload(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class UserResponse(BaseModel):
    id: int
    email: EmailStr
    full_name: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse


class ProtectedResponse(BaseModel):
    message: str
    user: UserResponse


class TodoCreatePayload(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: str = Field(min_length=1, max_length=200)


class TodoUpdatePayload(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: str | None = Field(default=None, min_length=1, max_length=200)
    completed: bool | None = None


class TodoResponse(BaseModel):
    id: int
    title: str
    completed: bool
    created_at: str


def get_connection() -> sqlite3.Connection:
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_db() -> None:
    with closing(get_connection()) as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE,
                full_name TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS todos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                completed INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )
        connection.commit()


def create_access_token(user_id: int) -> str:
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {"sub": str(user_id), "exp": expires_at}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    derived_key = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 100_000)
    return f"{salt.hex()}:{derived_key.hex()}"


def verify_password(password: str, password_hash: str) -> bool:
    try:
        salt_hex, derived_key_hex = password_hash.split(":", maxsplit=1)
    except ValueError:
        return False

    salt = bytes.fromhex(salt_hex)
    derived_key = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 100_000)
    return hmac.compare_digest(derived_key.hex(), derived_key_hex)


def serialize_user(row: sqlite3.Row) -> UserResponse:
    return UserResponse(id=row["id"], email=row["email"], full_name=row["full_name"])


def serialize_todo(row: sqlite3.Row) -> TodoResponse:
    return TodoResponse(
        id=row["id"],
        title=row["title"],
        completed=bool(row["completed"]),
        created_at=row["created_at"],
    )


async def get_current_user(
    authorization: Annotated[str | None, Header()] = None,
) -> UserResponse:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = authorization.removeprefix("Bearer ").strip()

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload["sub"])
    except (JWTError, KeyError, ValueError) as error:
        logger.warning("Token validation failed: %s", error)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error

    with closing(get_connection()) as connection:
        user = connection.execute(
            "SELECT id, email, full_name FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return serialize_user(user)


@app.middleware("http")
async def log_requests(request: Request, call_next) -> Response:
    started_at = datetime.now(timezone.utc)
    logger.info("Request started %s %s", request.method, request.url.path)

    try:
        response = await call_next(request)
    except Exception:
        logger.exception("Unhandled error during %s %s", request.method, request.url.path)
        raise

    duration = (datetime.now(timezone.utc) - started_at).total_seconds()
    logger.info(
        "Request completed %s %s status=%s duration=%.3fs",
        request.method,
        request.url.path,
        response.status_code,
        duration,
    )
    return response


@app.on_event("startup")
def on_startup() -> None:
    init_db()
    logger.info("API started")


@app.get("/health")
def healthcheck() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterPayload) -> UserResponse:
    password_hash = hash_password(payload.password)
    created_at = datetime.now(timezone.utc).isoformat()

    try:
        with closing(get_connection()) as connection:
            cursor = connection.execute(
                """
                INSERT INTO users (email, full_name, password_hash, created_at)
                VALUES (?, ?, ?, ?)
                """,
                (payload.email.lower(), payload.full_name, password_hash, created_at),
            )
            connection.commit()
            user_id = cursor.lastrowid
            user = connection.execute(
                "SELECT id, email, full_name FROM users WHERE id = ?",
                (user_id,),
            ).fetchone()
    except sqlite3.IntegrityError as error:
        logger.warning("Registration failed for %s: %s", payload.email, error)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Account already exists",
        ) from error

    assert user is not None
    return serialize_user(user)


@app.post("/login", response_model=TokenResponse)
def login(payload: LoginPayload) -> TokenResponse:
    with closing(get_connection()) as connection:
        user = connection.execute(
            "SELECT id, email, full_name, password_hash FROM users WHERE email = ?",
            (payload.email.lower(),),
        ).fetchone()

    if user is None or not verify_password(payload.password, user["password_hash"]):
        logger.warning("Invalid credentials for %s", payload.email)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

    response_user = UserResponse(id=user["id"], email=user["email"], full_name=user["full_name"])
    return TokenResponse(
        access_token=create_access_token(user["id"]),
        token_type="bearer",
        user=response_user,
    )


@app.get("/protected", response_model=ProtectedResponse)
def protected(current_user: Annotated[UserResponse, Depends(get_current_user)]) -> ProtectedResponse:
    return ProtectedResponse(message="Token is valid", user=current_user)


@app.get("/todos", response_model=list[TodoResponse])
def list_todos(current_user: Annotated[UserResponse, Depends(get_current_user)]) -> list[TodoResponse]:
    with closing(get_connection()) as connection:
        rows = connection.execute(
            """
            SELECT id, title, completed, created_at
            FROM todos
            WHERE user_id = ?
            ORDER BY id DESC
            """,
            (current_user.id,),
        ).fetchall()

    return [serialize_todo(row) for row in rows]


@app.post("/todos", response_model=TodoResponse, status_code=status.HTTP_201_CREATED)
def create_todo(
    payload: TodoCreatePayload,
    current_user: Annotated[UserResponse, Depends(get_current_user)],
) -> TodoResponse:
    created_at = datetime.now(timezone.utc).isoformat()

    with closing(get_connection()) as connection:
        cursor = connection.execute(
            """
            INSERT INTO todos (user_id, title, completed, created_at)
            VALUES (?, ?, 0, ?)
            """,
            (current_user.id, payload.title, created_at),
        )
        connection.commit()
        todo = connection.execute(
            "SELECT id, title, completed, created_at FROM todos WHERE id = ?",
            (cursor.lastrowid,),
        ).fetchone()

    assert todo is not None
    return serialize_todo(todo)


@app.patch("/todos/{todo_id}", response_model=TodoResponse)
def update_todo(
    todo_id: int,
    payload: TodoUpdatePayload,
    current_user: Annotated[UserResponse, Depends(get_current_user)],
) -> TodoResponse:
    with closing(get_connection()) as connection:
        existing = connection.execute(
            "SELECT id, title, completed, created_at FROM todos WHERE id = ? AND user_id = ?",
            (todo_id, current_user.id),
        ).fetchone()

        if existing is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Todo not found")

        title = payload.title if payload.title is not None else existing["title"]
        completed = payload.completed if payload.completed is not None else bool(existing["completed"])

        connection.execute(
            "UPDATE todos SET title = ?, completed = ? WHERE id = ? AND user_id = ?",
            (title, int(completed), todo_id, current_user.id),
        )
        connection.commit()
        updated = connection.execute(
            "SELECT id, title, completed, created_at FROM todos WHERE id = ?",
            (todo_id,),
        ).fetchone()

    assert updated is not None
    return serialize_todo(updated)


@app.delete("/todos/{todo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_todo(
    todo_id: int,
    current_user: Annotated[UserResponse, Depends(get_current_user)],
) -> Response:
    with closing(get_connection()) as connection:
        deleted = connection.execute(
            "DELETE FROM todos WHERE id = ? AND user_id = ?",
            (todo_id, current_user.id),
        )
        connection.commit()

    if deleted.rowcount == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Todo not found")

    return Response(status_code=status.HTTP_204_NO_CONTENT)
