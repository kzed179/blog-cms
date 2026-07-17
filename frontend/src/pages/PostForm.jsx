import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api";

export default function PostForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState("");
  const [published, setPublished] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (editing) {
      api.getPost(id).then((post) => {
        setTitle(post.title);
        setContent(post.content);
        setTags(post.tags.map((t) => t.name).join(", "));
        setPublished(post.published);
      });
    }
  }, [id, editing]);

  async function submit(e) {
    e.preventDefault();
    setError("");
    const payload = {
      title,
      content,
      published,
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
    };
    try {
      const post = editing ? await api.updatePost(id, payload) : await api.createPost(payload);
      navigate(`/posts/${post.id}`);
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <h2>{editing ? "Edit post" : "New post"}</h2>
      {error && <p className="error">{error}</p>}
      <form onSubmit={submit}>
        <input
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <textarea
          placeholder="Write your post..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          required
        />
        <input
          placeholder="Tags (comma-separated)"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
        />
        <label>
          <input
            type="checkbox"
            checked={published}
            onChange={(e) => setPublished(e.target.checked)}
          />{" "}
          Published
        </label>
        <button type="submit">{editing ? "Save changes" : "Publish"}</button>
      </form>
    </div>
  );
}
