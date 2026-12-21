import base64

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_session
from ..deps import current_user
from ..models import Family, FamilyPhoto
from ..schemas import PhotoCaptionIn, PhotoOut

router = APIRouter(
    prefix="/api", tags=["photos"], dependencies=[Depends(current_user)]
)

ALLOWED = {"image/jpeg", "image/png", "image/webp", "image/gif"}
MAX_BYTES = 6_000_000


def _get(db: Session, photo_id: int) -> FamilyPhoto:
    photo = db.get(FamilyPhoto, photo_id)
    if not photo:
        raise HTTPException(404, "Photo not found")
    return photo


@router.get("/families/{family_id}/photos", response_model=list[PhotoOut])
def list_photos(family_id: int, db: Session = Depends(get_session)):
    return list(
        db.scalars(
            select(FamilyPhoto)
            .where(FamilyPhoto.family_id == family_id)
            .order_by(FamilyPhoto.created_at.desc(), FamilyPhoto.id.desc())
        )
    )


@router.post("/families/{family_id}/photos", response_model=PhotoOut, status_code=201)
async def add_photo(
    family_id: int,
    file: UploadFile = File(...),
    caption: str = Form(default=""),
    db: Session = Depends(get_session),
):
    if not db.get(Family, family_id):
        raise HTTPException(404, "Family not found")
    mime = (file.content_type or "").lower()
    if mime not in ALLOWED:
        raise HTTPException(400, "Use a JPG, PNG, WebP or GIF image")
    raw = await file.read()
    if not raw:
        raise HTTPException(400, "The file is empty")
    if len(raw) > MAX_BYTES:
        raise HTTPException(413, "Photo is larger than 6 MB")
    photo = FamilyPhoto(
        family_id=family_id,
        caption=caption.strip()[:160],
        mime=mime,
        data=base64.b64encode(raw).decode("ascii"),
    )
    db.add(photo)
    db.commit()
    db.refresh(photo)
    return photo


@router.get("/photos/{photo_id}/image")
def photo_image(photo_id: int, db: Session = Depends(get_session)):
    photo = _get(db, photo_id)
    return Response(
        content=base64.b64decode(photo.data),
        media_type=photo.mime,
        headers={"Cache-Control": "private, max-age=3600"},
    )


@router.patch("/photos/{photo_id}", response_model=PhotoOut)
def rename_photo(photo_id: int, payload: PhotoCaptionIn, db: Session = Depends(get_session)):
    photo = _get(db, photo_id)
    photo.caption = payload.caption.strip()[:160]
    db.commit()
    db.refresh(photo)
    return photo


@router.delete("/photos/{photo_id}", status_code=204)
def delete_photo(photo_id: int, db: Session = Depends(get_session)):
    db.delete(_get(db, photo_id))
    db.commit()
