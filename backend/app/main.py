from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .init_db import init_db
from .routers import auth, backup, families, members, photos, relationships, search, tree


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="Family Tree API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok"}


app.include_router(auth.router)
app.include_router(families.router)
app.include_router(members.router)
app.include_router(relationships.router)
app.include_router(search.router)
app.include_router(tree.router)
app.include_router(photos.router)
app.include_router(backup.router)
