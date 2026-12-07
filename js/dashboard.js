import { supabase } from "./supabase.js";

const nameEl = document.querySelector("#header-name");
const avatarEl = document.querySelector("#avatar-initial");
const logout = document.querySelector("#logout-button");
const postForm = document.querySelector("#post-form");
const postMessage = document.querySelector("#post-message");
const publishButton = document.querySelector("#publish-button");
const feedList = document.querySelector("#feed-list");
const refreshButton = document.querySelector("#refresh-feed");
const searchInput = document.querySelector("#feed-search");
const platformFilter = document.querySelector("#platform-filter");
const resultsNote = document.querySelector("#results-note");
let currentUser = null;
let allPosts = [];
let likeRows = [];
let commentRows = [];

function message(text, type = "") {
  postMessage.textContent = text;
  postMessage.className = `form-message ${type}`;
}
function makeElement(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}
function safeExternalUrl(raw) {
  try {
    const parsed = new URL(String(raw).trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.href;
  } catch { return null; }
}
function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
function platformLabel(platform) {
  return ({ youtube: "YouTube", instagram: "Instagram", facebook: "Facebook", telegram: "Telegram", website: "Website", other: "Other" })[platform] || "Shared link";
}
function countForPost(rows, postId) { return rows.filter(row => row.post_id === postId).length; }
function showEmpty(title, description) {
  const state = makeElement("div", "empty-state");
  state.append(makeElement("div", "empty-icon", "✧"), makeElement("h3", "", title), makeElement("p", "", description));
  feedList.replaceChildren(state);
}

function renderComment(comment, postId) {
  const item = makeElement("div", "comment-item");
  const body = makeElement("div", "comment-body");
  const author = comment.profiles?.display_name || comment.profiles?.username || "Member";
  body.append(makeElement("strong", "", author), makeElement("p", "", comment.content));
  body.append(makeElement("small", "", formatDate(comment.created_at)));
  item.append(body);
  if (comment.user_id === currentUser.id) {
    const remove = makeElement("button", "text-action danger-action", "Delete");
    remove.type = "button";
    remove.addEventListener("click", () => deleteComment(comment.id, postId));
    item.append(remove);
  }
  return item;
}

function renderPost(post) {
  const card = makeElement("article", "post-card");
  card.dataset.postId = post.id;
  const top = makeElement("div", "post-top");
  const author = makeElement("div", "post-author");
  const authorName = post.profiles?.display_name || post.profiles?.username || "JustGrow member";
  const initial = authorName.trim().charAt(0).toUpperCase() || "M";
  author.append(makeElement("span", "post-avatar", initial));
  const authorText = makeElement("div", "post-author-text");
  authorText.append(makeElement("strong", "", authorName));
  authorText.append(makeElement("small", "", `@${post.profiles?.username || "member"} · ${formatDate(post.created_at)}`));
  author.append(authorText);
  top.append(author, makeElement("span", "platform-tag", platformLabel(post.platform)));
  card.append(top, makeElement("h3", "post-title", post.title));
  if (post.description) card.append(makeElement("p", "post-description", post.description));
  const safeUrl = safeExternalUrl(post.url);
  if (safeUrl) {
    const link = makeElement("a", "post-link", "Open shared link ↗");
    link.href = safeUrl; link.target = "_blank"; link.rel = "noopener noreferrer";
    card.append(link);
  }

  const interaction = makeElement("div", "interaction-bar");
  const postLikes = likeRows.filter(row => row.post_id === post.id);
  const liked = postLikes.some(row => row.user_id === currentUser.id);
  const likeButton = makeElement("button", `interaction-button${liked ? " is-liked" : ""}`, `${liked ? "♥" : "♡"} Like · ${postLikes.length}`);
  likeButton.type = "button"; likeButton.setAttribute("aria-pressed", String(liked));
  likeButton.addEventListener("click", () => toggleLike(post.id, liked, likeButton));
  const postComments = commentRows.filter(row => row.post_id === post.id);
  const commentsButton = makeElement("button", "interaction-button", `▤ Comments · ${postComments.length}`);
  commentsButton.type = "button";
  interaction.append(likeButton, commentsButton);
  card.append(interaction);

  const commentsPanel = makeElement("section", "comments-panel");
  commentsPanel.hidden = true;
  const commentsList = makeElement("div", "comments-list");
  if (postComments.length) postComments.forEach(comment => commentsList.append(renderComment(comment, post.id)));
  else commentsList.append(makeElement("p", "no-comments", "No comments yet. Start the conversation."));
  const commentForm = makeElement("form", "comment-form");
  const commentInput = makeElement("input", "", undefined);
  commentInput.type = "text"; commentInput.name = "content"; commentInput.maxLength = 500;
  commentInput.placeholder = "Write a respectful comment…"; commentInput.required = true;
  const send = makeElement("button", "btn btn-primary btn-small", "Comment"); send.type = "submit";
  commentForm.append(commentInput, send);
  commentForm.addEventListener("submit", event => submitComment(event, post.id, commentInput, send));
  commentsPanel.append(commentsList, commentForm);
  commentsButton.addEventListener("click", () => { commentsPanel.hidden = !commentsPanel.hidden; });
  card.append(commentsPanel);

  if (post.user_id === currentUser.id) {
    const actions = makeElement("div", "post-actions");
    const edit = makeElement("button", "text-action", "Edit"); edit.type = "button"; edit.addEventListener("click", () => editPost(post));
    const remove = makeElement("button", "text-action danger-action", "Delete post"); remove.type = "button"; remove.addEventListener("click", () => deletePost(post.id));
    actions.append(edit, remove); card.append(actions);
  }
  return card;
}

function renderFeed() {
  const term = (searchInput.value || "").trim().toLowerCase();
  const platform = platformFilter.value;
  const filtered = allPosts.filter(post => {
    const matchesPlatform = platform === "all" || post.platform === platform;
    const haystack = [post.title, post.description, post.profiles?.display_name, post.profiles?.username, post.platform].join(" ").toLowerCase();
    return matchesPlatform && (!term || haystack.includes(term));
  });
  resultsNote.textContent = `${filtered.length} ${filtered.length === 1 ? "post" : "posts"} shown · latest 100 public posts loaded`;
  if (!filtered.length) return showEmpty("No matching posts", "Try another keyword or choose a different platform filter.");
  feedList.replaceChildren();
  filtered.forEach(post => feedList.append(renderPost(post)));
}

async function loadFeed() {
  feedList.replaceChildren(makeElement("div", "feed-loading", "Loading posts…"));
  const { data: posts, error: postsError } = await supabase.from("posts")
    .select("id,user_id,platform,title,url,description,created_at,profiles!posts_user_id_fkey(display_name,username)")
    .eq("visibility", "public").eq("status", "published").order("created_at", { ascending: false }).limit(100);
  if (postsError) {
    console.error("Feed load error:", postsError);
    return showEmpty("Could not load the feed", postsError.message);
  }
  allPosts = posts || [];
  const ids = allPosts.map(post => post.id);
  likeRows = []; commentRows = [];
  if (ids.length) {
    const [likesResult, commentsResult] = await Promise.all([
      supabase.from("post_likes").select("post_id,user_id").in("post_id", ids),
      supabase.from("post_comments").select("id,post_id,user_id,content,created_at,profiles!post_comments_user_id_fkey(display_name,username)").in("post_id", ids).order("created_at", { ascending: true })
    ]);
    if (likesResult.error) console.error("Likes load error:", likesResult.error);
    else likeRows = likesResult.data || [];
    if (commentsResult.error) console.error("Comments load error:", commentsResult.error);
    else commentRows = commentsResult.data || [];
  }
  renderFeed();
}

async function toggleLike(postId, isLiked, button) {
  button.disabled = true;
  let result;
  if (isLiked) result = await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", currentUser.id);
  else result = await supabase.from("post_likes").insert({ post_id: postId, user_id: currentUser.id });
  button.disabled = false;
  if (result.error) { alert(`Could not update like: ${result.error.message}`); return; }
  await loadFeed();
}

async function submitComment(event, postId, input, button) {
  event.preventDefault();
  const content = input.value.trim();
  if (!content || content.length > 500) return;
  button.disabled = true;
  const { error } = await supabase.from("post_comments").insert({ post_id: postId, user_id: currentUser.id, content });
  button.disabled = false;
  if (error) { alert(`Could not add comment: ${error.message}`); return; }
  await loadFeed();
  const card = feedList.querySelector(`[data-post-id="${postId}"]`);
  const panel = card?.querySelector(".comments-panel");
  if (panel) panel.hidden = false;
}

async function deleteComment(commentId, postId) {
  if (!confirm("Delete your comment?")) return;
  const { error } = await supabase.from("post_comments").delete().eq("id", commentId).eq("user_id", currentUser.id);
  if (error) return alert(`Could not delete comment: ${error.message}`);
  await loadFeed();
}

async function editPost(post) {
  const title = prompt("Update post title:", post.title);
  if (title === null) return;
  const cleanTitle = title.trim();
  if (!cleanTitle || cleanTitle.length > 120) return alert("Title must be between 1 and 120 characters.");
  const urlInput = prompt("Update link (http:// or https://):", post.url);
  if (urlInput === null) return;
  const safeUrl = safeExternalUrl(urlInput);
  if (!safeUrl) return alert("Please enter a valid http:// or https:// link.");
  const description = prompt("Update description (optional):", post.description || "");
  if (description === null) return;
  if (description.length > 500) return alert("Description can be up to 500 characters.");
  const { error } = await supabase.from("posts").update({ title: cleanTitle, url: safeUrl, description }).eq("id", post.id).eq("user_id", currentUser.id);
  if (error) return alert(`Could not update post: ${error.message}`);
  await loadFeed();
}
async function deletePost(id) {
  if (!confirm("Delete this post? This cannot be undone.")) return;
  const { error } = await supabase.from("posts").delete().eq("id", id).eq("user_id", currentUser.id);
  if (error) return alert(`Could not delete post: ${error.message}`);
  await loadFeed();
}

postForm?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!currentUser) return message("Please log in again to publish.", "error");
  const form = new FormData(postForm);
  const title = String(form.get("title") || "").trim();
  const url = safeExternalUrl(form.get("url") || "");
  const description = String(form.get("description") || "").trim();
  if (!url) return message("Enter a valid link starting with http:// or https://.", "error");
  if (!title || title.length > 120 || description.length > 500) return message("Please check the title and description lengths.", "error");
  publishButton.disabled = true; message("Publishing your post…");
  const { error } = await supabase.from("posts").insert({ user_id: currentUser.id, platform: String(form.get("platform")), title, url, description, visibility: "public", status: "published" });
  publishButton.disabled = false;
  if (error) { console.error("Post publish error:", error); message(error.message, "error"); return; }
  postForm.reset(); message("Your post is live in the community feed!", "success"); await loadFeed();
});
refreshButton?.addEventListener("click", loadFeed);
searchInput?.addEventListener("input", renderFeed);
platformFilter?.addEventListener("change", renderFeed);
logout?.addEventListener("click", async () => { await supabase.auth.signOut(); location.replace("login.html"); });

async function init() {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session) return location.replace("login.html");
  currentUser = session.user;
  const { data: profile, error } = await supabase.from("profiles").select("display_name, username, role").eq("id", currentUser.id).single();
  if (error) { console.error("Profile load error:", error); nameEl.textContent = currentUser.email || "Member"; }
  else {
    const name = profile.display_name || profile.username || "Member";
    nameEl.textContent = name; avatarEl.textContent = name.charAt(0).toUpperCase();
    if (profile.role === "admin" && !document.querySelector("#admin-nav-link")) {
      const adminLink = makeElement("a", "side-link"); adminLink.id = "admin-nav-link"; adminLink.href = "admin/index.html";
      adminLink.append(makeElement("span", "", "⬡"), document.createTextNode(" Admin panel"));
      document.querySelector(".sidebar .side-label").after(adminLink);
    }
  }
  await loadFeed();
}
init();
