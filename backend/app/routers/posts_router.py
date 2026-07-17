import math
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, func
from sqlalchemy.orm import Session, joinedload

from app import models, schemas, auth
from app.database import get_db

router = APIRouter(prefix="/posts", tags=["posts"])


def _get_or_create_tags(db: Session, tag_names: list[str]) -> list[models.Tag]:
    tags = []
    for raw in tag_names:
        name = raw.strip().lower()
        if not name:
            continue
        tag = db.query(models.Tag).filter(models.Tag.name == name).first()
        if not tag:
            tag = models.Tag(name=name)
            db.add(tag)
            db.flush()
        tags.append(tag)
    return tags


def _serialize_post(db: Session, post: models.Post, current_user: Optional[models.User]) -> dict:
    like_count = db.query(func.count(models.Like.id)).filter(models.Like.post_id == post.id).scalar()
    comment_count = (
        db.query(func.count(models.Comment.id)).filter(models.Comment.post_id == post.id).scalar()
    )
    liked_by_me = False
    if current_user:
        liked_by_me = (
            db.query(models.Like)
            .filter(models.Like.post_id == post.id, models.Like.user_id == current_user.id)
            .first()
            is not None
        )
    return {
        "id": post.id,
        "title": post.title,
        "content": post.content,
        "published": bool(post.published),
        "created_at": post.created_at,
        "updated_at": post.updated_at,
        "author": post.author,
        "tags": post.tags,
        "like_count": like_count or 0,
        "comment_count": comment_count or 0,
        "liked_by_me": liked_by_me,
    }


@router.get("", response_model=schemas.PaginatedPosts)
def list_posts(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    q: Optional[str] = Query(None, description="Search title/content"),
    tag: Optional[str] = Query(None, description="Filter by tag name"),
    author: Optional[str] = Query(None, description="Filter by author username"),
    db: Session = Depends(get_db),
):
    query = db.query(models.Post).options(
        joinedload(models.Post.author), joinedload(models.Post.tags)
    ).filter(models.Post.published == 1)

    if q:
        like = f"%{q}%"
        query = query.filter(or_(models.Post.title.ilike(like), models.Post.content.ilike(like)))

    if tag:
        query = query.join(models.Post.tags).filter(models.Tag.name == tag.strip().lower())

    if author:
        query = query.join(models.Post.author).filter(models.User.username == author)

    total = query.distinct().count()
    posts = (
        query.order_by(models.Post.created_at.desc())
        .distinct()
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    items = []
    for post in posts:
        like_count = db.query(func.count(models.Like.id)).filter(models.Like.post_id == post.id).scalar()
        comment_count = (
            db.query(func.count(models.Comment.id)).filter(models.Comment.post_id == post.id).scalar()
        )
        items.append(
            {
                "id": post.id,
                "title": post.title,
                "published": bool(post.published),
                "created_at": post.created_at,
                "author": post.author,
                "tags": post.tags,
                "like_count": like_count or 0,
                "comment_count": comment_count or 0,
            }
        )

    pages = max(1, math.ceil(total / page_size))
    return schemas.PaginatedPosts(items=items, total=total, page=page, page_size=page_size, pages=pages)


@router.post("", response_model=schemas.PostOut, status_code=status.HTTP_201_CREATED)
def create_post(
    payload: schemas.PostCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    tags = _get_or_create_tags(db, payload.tags)
    post = models.Post(
        title=payload.title,
        content=payload.content,
        published=1 if payload.published else 0,
        author_id=current_user.id,
        tags=tags,
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    return _serialize_post(db, post, current_user)


@router.get("/{post_id}", response_model=schemas.PostOut)
def get_post(
    post_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[models.User] = Depends(auth.get_current_user_optional),
):
    post = db.query(models.Post).options(
        joinedload(models.Post.author), joinedload(models.Post.tags)
    ).filter(models.Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    return _serialize_post(db, post, current_user)


@router.put("/{post_id}", response_model=schemas.PostOut)
def update_post(
    post_id: int,
    payload: schemas.PostUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    post = db.query(models.Post).filter(models.Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    if post.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not allowed to edit this post")

    if payload.title is not None:
        post.title = payload.title
    if payload.content is not None:
        post.content = payload.content
    if payload.published is not None:
        post.published = 1 if payload.published else 0
    if payload.tags is not None:
        post.tags = _get_or_create_tags(db, payload.tags)

    db.commit()
    db.refresh(post)
    return _serialize_post(db, post, current_user)


@router.delete("/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_post(
    post_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    post = db.query(models.Post).filter(models.Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    if post.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not allowed to delete this post")
    db.delete(post)
    db.commit()
    return None


# ---------- Comments (nested under posts) ----------

@router.get("/{post_id}/comments", response_model=list[schemas.CommentOut])
def list_comments(post_id: int, db: Session = Depends(get_db)):
    post = db.query(models.Post).filter(models.Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    return (
        db.query(models.Comment)
        .options(joinedload(models.Comment.author))
        .filter(models.Comment.post_id == post_id)
        .order_by(models.Comment.created_at.asc())
        .all()
    )


@router.post("/{post_id}/comments", response_model=schemas.CommentOut, status_code=status.HTTP_201_CREATED)
def create_comment(
    post_id: int,
    payload: schemas.CommentCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    post = db.query(models.Post).filter(models.Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    comment = models.Comment(content=payload.content, post_id=post_id, author_id=current_user.id)
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return comment


@router.delete("/{post_id}/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(
    post_id: int,
    comment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    comment = (
        db.query(models.Comment)
        .filter(models.Comment.id == comment_id, models.Comment.post_id == post_id)
        .first()
    )
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    if comment.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not allowed to delete this comment")
    db.delete(comment)
    db.commit()
    return None


# ---------- Likes ----------

@router.post("/{post_id}/like", response_model=schemas.LikeOut)
def like_post(
    post_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    post = db.query(models.Post).filter(models.Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    existing = (
        db.query(models.Like)
        .filter(models.Like.post_id == post_id, models.Like.user_id == current_user.id)
        .first()
    )
    if not existing:
        db.add(models.Like(post_id=post_id, user_id=current_user.id))
        db.commit()

    like_count = db.query(func.count(models.Like.id)).filter(models.Like.post_id == post_id).scalar()
    return schemas.LikeOut(liked=True, like_count=like_count or 0)


@router.delete("/{post_id}/like", response_model=schemas.LikeOut)
def unlike_post(
    post_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    existing = (
        db.query(models.Like)
        .filter(models.Like.post_id == post_id, models.Like.user_id == current_user.id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()

    like_count = db.query(func.count(models.Like.id)).filter(models.Like.post_id == post_id).scalar()
    return schemas.LikeOut(liked=False, like_count=like_count or 0)
