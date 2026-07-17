# Blog CMS

A small blog platform demonstrating relational data (users → posts → comments/likes/tags), pagination, and search.

Stack: FastAPI + SQLAlchemy + PostgreSQL (backend), React + Vite (frontend).

## Features

- Register / log in (JWT auth, bcrypt password hashing)
- Create, edit, delete posts (author-only)
- Tags (many-to-many), filter posts by tag
- Comments (create, delete own)
- Likes (toggle, unique per user/post)
- Paginated, searchable post feed (search title + content)

## Data model

- `users` — id, username, email, hashed_password, bio
- `posts` — id, title, content, published, author_id → users
- `comments` — id, content, post_id → posts, author_id → users
- `likes` — id, post_id → posts, user_id → users (unique per pair)
- `tags` — id, name
- `post_tags` — many-to-many join table between posts and tags

## Backend setup

**Requires Python 3.11 or 3.12.** Several dependencies (pydantic-core, bcrypt, psycopg2) are compiled packages that may not have prebuilt wheels yet for brand-new Python releases (e.g. 3.14), which causes local source builds to fail. If `python3 --version` shows something newer than 3.12, install 3.12 separately (`brew install python@3.12`) and use it below.

```bash
cd backend
python3.12 -m venv venv         # use whichever 3.11/3.12 interpreter you have
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install --upgrade pip
pip install -r requirements.txt

cp .env.example .env
# Edit .env: set DATABASE_URL to your Postgres instance, e.g.
#   postgresql://blog_user:blog_pass@localhost:5432/blog_cms
# For a zero-setup local demo, you can instead use:
#   DATABASE_URL=sqlite:///./blog.db

uvicorn app.main:app --reload --port 8000
```

Tables are created automatically on startup (`Base.metadata.create_all`). API docs at `http://localhost:8000/docs`.

If using Postgres, create the database/user first, e.g.:

```sql
CREATE USER blog_user WITH PASSWORD 'blog_pass';
CREATE DATABASE blog_cms OWNER blog_user;
```

## Frontend setup

```bash
cd frontend
npm install
npm run dev
```

Runs at `http://localhost:5173`, proxying `/api/*` to the backend on port 8000.

## Key endpoints

| Method | Path | Description |
|---|---|---|
| POST | /auth/register | Create account |
| POST | /auth/login | Get JWT (OAuth2 form: username, password) |
| GET | /auth/me | Current user |
| GET | /posts?page=&page_size=&q=&tag=&author= | Paginated/search/filter feed |
| POST | /posts | Create post (auth) |
| GET | /posts/{id} | Post detail |
| PUT | /posts/{id} | Update post (author only) |
| DELETE | /posts/{id} | Delete post (author only) |
| GET/POST | /posts/{id}/comments | List / add comments |
| DELETE | /posts/{id}/comments/{comment_id} | Delete own comment |
| POST/DELETE | /posts/{id}/like | Like / unlike (toggle) |
| GET | /tags | List all tags |

## Notes on what this demonstrates

- **Relational data**: users → posts → comments/likes, plus a many-to-many posts↔tags join table.
- **Pagination**: `/posts` returns `{items, total, page, page_size, pages}`; frontend has prev/next controls.
- **Search**: `q` param does a case-insensitive `ILIKE` match against title and content.
