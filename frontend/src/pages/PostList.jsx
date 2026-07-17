import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";

export default function PostList() {
  const [params, setParams] = useSearchParams();
  const page = parseInt(params.get("page") || "1", 10);
  const q = params.get("q") || "";
  const tag = params.get("tag") || "";

  const [data, setData] = useState(null);
  const [search, setSearch] = useState(q);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .listPosts({ page, pageSize: 10, q, tag })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [page, q, tag]);

  function submitSearch(e) {
    e.preventDefault();
    setParams({ page: "1", q: search, ...(tag ? { tag } : {}) });
  }

  function goToPage(p) {
    setParams({ page: String(p), ...(q ? { q } : {}), ...(tag ? { tag } : {}) });
  }

  return (
    <div>
      <form className="search-bar" onSubmit={submitSearch}>
        <input
          placeholder="Search posts..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button type="submit">Search</button>
      </form>

      {tag && (
        <p>
          Filtering by tag <strong>#{tag}</strong> —{" "}
          <Link to="/">clear</Link>
        </p>
      )}

      {error && <p className="error">{error}</p>}

      {!data && !error && <p>Loading...</p>}

      {data && data.items.length === 0 && <p>No posts found.</p>}

      {data &&
        data.items.map((post) => (
          <div className="post-card" key={post.id}>
            <h3>
              <Link to={`/posts/${post.id}`}>{post.title}</Link>
            </h3>
            <div className="post-meta">
              by {post.author.username} · {new Date(post.created_at).toLocaleDateString()} ·{" "}
              {post.like_count} likes · {post.comment_count} comments
            </div>
            {post.tags.length > 0 && (
              <div className="tags">
                {post.tags.map((t) => (
                  <span
                    key={t.id}
                    className="tag"
                    style={{ cursor: "pointer" }}
                    onClick={() => setParams({ page: "1", tag: t.name })}
                  >
                    #{t.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}

      {data && data.pages > 1 && (
        <div className="pagination">
          <button disabled={page <= 1} onClick={() => goToPage(page - 1)}>
            Prev
          </button>
          <span>
            Page {data.page} of {data.pages}
          </span>
          <button disabled={page >= data.pages} onClick={() => goToPage(page + 1)}>
            Next
          </button>
        </div>
      )}
    </div>
  );
}
