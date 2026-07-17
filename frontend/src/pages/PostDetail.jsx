import React, { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../AuthContext";

export default function PostDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [error, setError] = useState("");

  function load() {
    api.getPost(id).then(setPost).catch((e) => setError(e.message));
    api.listComments(id).then(setComments).catch((e) => setError(e.message));
  }

  useEffect(load, [id]);

  async function toggleLike() {
    if (!user) return navigate("/login");
    const result = post.liked_by_me ? await api.unlikePost(id) : await api.likePost(id);
    setPost({ ...post, liked_by_me: result.liked, like_count: result.like_count });
  }

  async function submitComment(e) {
    e.preventDefault();
    if (!user) return navigate("/login");
    if (!newComment.trim()) return;
    const c = await api.createComment(id, newComment);
    setComments([...comments, c]);
    setNewComment("");
  }

  async function removeComment(commentId) {
    await api.deleteComment(id, commentId);
    setComments(comments.filter((c) => c.id !== commentId));
  }

  async function removePost() {
    if (!confirm("Delete this post?")) return;
    await api.deletePost(id);
    navigate("/");
  }

  if (error) return <p className="error">{error}</p>;
  if (!post) return <p>Loading...</p>;

  const isAuthor = user && user.id === post.author.id;

  return (
    <div>
      <h2>{post.title}</h2>
      <div className="post-meta">
        by {post.author.username} · {new Date(post.created_at).toLocaleDateString()}
      </div>

      {post.tags.length > 0 && (
        <div className="tags">
          {post.tags.map((t) => (
            <span className="tag" key={t.id}>
              #{t.name}
            </span>
          ))}
        </div>
      )}

      <p style={{ whiteSpace: "pre-wrap", marginTop: "1rem" }}>{post.content}</p>

      <div className="post-actions">
        <button className={`like-btn ${post.liked_by_me ? "liked" : ""}`} onClick={toggleLike}>
          {post.liked_by_me ? "♥ Liked" : "♡ Like"} ({post.like_count})
        </button>
        {isAuthor && (
          <>
            <Link to={`/posts/${id}/edit`}>Edit</Link>
            <button onClick={removePost}>Delete</button>
          </>
        )}
      </div>

      <h3>Comments ({comments.length})</h3>

      {user ? (
        <form onSubmit={submitComment}>
          <textarea
            style={{ minHeight: 80 }}
            placeholder="Write a comment..."
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
          />
          <button type="submit">Post comment</button>
        </form>
      ) : (
        <p>
          <Link to="/login">Log in</Link> to comment.
        </p>
      )}

      {comments.map((c) => (
        <div className="comment" key={c.id}>
          <div className="comment-meta">
            {c.author.username} · {new Date(c.created_at).toLocaleDateString()}
            {user && user.id === c.author.id && (
              <>
                {" "}
                · <button onClick={() => removeComment(c.id)}>delete</button>
              </>
            )}
          </div>
          <p>{c.content}</p>
        </div>
      ))}
    </div>
  );
}
