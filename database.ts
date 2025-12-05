import sqlite3 from "sqlite3";
import { open as sqlopen } from "sqlite";
import argon2 from "argon2";

// sqlite.open returns a generic type yet that type is reported as not being generic at the same time
let database: any = null;

export async function open(filename: string) {
  if (database) {
    throw new Error("Database already opened!");
  } else {
    database = await sqlopen({
      filename: filename,
      driver: sqlite3.Database,
    });
  }
}

export async function all(query: string, args: any[]) {
  return database.all(query, args);
}

export async function close() {
  if (database) {
    database.close();
    database = null;
  } else {
    throw new Error("No database was opened!");
  }
}

export async function setup() {
  try {
    await database.exec("PRAGMA foreign_keys=ON");
    await database.exec(
      "CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, password TEXT NOT NULL, email TEXT UNIQUE NOT NULL)"
    );
    await database.exec(
      "CREATE TABLE IF NOT EXISTS pending_users(id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, email TEXT UNIQUE NOT NULL, token TEXT UNIQUE NOT NULL)"
    );
    await database.exec(
      "CREATE TABLE IF NOT EXISTS roles(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE NOT NULL)"
    );
    await database.exec(
      "CREATE TABLE IF NOT EXISTS user_roles(user INTEGER REFERENCES users(id) ON DELETE CASCADE, role INTEGER REFERENCES roles(id) ON DELETE CASCADE, PRIMARY KEY(user, role))"
    );
    await database.exec(
      "CREATE TABLE IF NOT EXISTS tokens(id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT UNIQUE NOT NULL)"
    );
    await database.exec(
      "CREATE TABLE IF NOT EXISTS prefixes(user INTEGER REFERENCES users(id) ON DELETE CASCADE, prefix TEXT NOT NULL, PRIMARY KEY (user, prefix))"
    );
    await database.exec(
      "CREATE TABLE IF NOT EXISTS comments(id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT, deck TEXT NOT NULL, slide TEXT NOT NULL, markdown TEXT, html TEXT, location TEXT, created INTEGER NOT NULL)"
    );
    await database.exec(
      "CREATE TABLE IF NOT EXISTS answers(id INTEGER PRIMARY KEY AUTOINCREMENT, comment INTEGER REFERENCES comments(id) ON DELETE CASCADE, markdown TEXT, html TEXT, created INTEGER NOT NULL)"
    );
    await database.exec(
      "CREATE TABLE IF NOT EXISTS votes(id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT, comment INTEGER REFERENCES comments(id) ON DELETE CASCADE, UNIQUE(token, comment))"
    );
    const user = await createUser(
      "test",
      await argon2.hash("test"),
      "sebastian.hauer@tu-dortmund.de"
    );
    const role = await createRole("admin");
    if (user && role) {
      await registerPrefix(user.id, "test");
      await assignRole(user.id, role.id);
    }
  } catch (error) {
    console.error(error);
  }
}

export async function createPendingUser(
  username: string,
  email: string,
  token: string
) {
  const result = await database.get(
    "INSERT INTO pending_users (username, email, token) VALUES (?, ?, ?) ON CONFLICT DO NOTHING RETURNING id",
    username,
    email,
    token
  );
  return result;
}

export async function getPendingUser(token: string) {
  return await database.get(
    "SELECT * FROM pending_users WHERE token = ?",
    token
  );
}

export async function getPendingUsers() {
  return await database.all("SELECT * FROM pending_users");
}

export async function createUser(
  username: string,
  password: string,
  email: string
) {
  const result = await database.get(
    "INSERT INTO users (username, password, email) VALUES (?, ?, ?) ON CONFLICT DO NOTHING RETURNING id",
    username,
    password,
    email
  );
  return result;
}

export async function reserveUser(
  username: string,
  email: string,
  token: string
) {
  const result = await database.get(
    "INSERT INTO pending_users (username, email, token) VALUES (?, ?, ?) ON CONFLICT DO NOTHING RETURNING id",
    username,
    email,
    token
  );
  return result.id;
}

export async function deleteReservation(token: string) {
  return await database.run("DELETE FROM pending_users WHERE token = ?", token);
}

export async function getUser(id: number | string): Promise<FeedbackUser> {
  if (typeof id === "number") {
    return await database.get("SELECT * FROM users WHERE id = ?", [id]);
  } else {
    return await database.get("SELECT * FROM users WHERE username = ?", [id]);
  }
}

export async function getUsers(): Promise<FeedbackUser[]> {
  return await database.all("SELECT * FROM users");
}

export async function createRole(name: string) {
  return await database.get(
    "INSERT INTO roles (name) VALUES (?) ON CONFLICT DO NOTHING RETURNING id",
    name
  );
}

export async function assignRole(user_id: number, role_id: number) {
  return await database.get(
    "INSERT INTO user_roles(user, role) VALUES (?,?) ON CONFLICT DO NOTHING",
    user_id,
    role_id
  );
}

export async function getRoles(user: FeedbackUser | number) {
  const user_id = typeof user === "number" ? user : user.id;
  const result = await database.all(
    "SELECT roles.name FROM user_roles LEFT JOIN roles ON user_roles.role = roles.id WHERE user = ?",
    user_id
  );
  return result.map((entry: any) => entry.name);
}

export async function archiveToken(token: string) {
  return await database.get(
    "INSERT INTO tokens (token) VALUES (?) ON CONFLICT DO NOTHING RETURNING id",
    token
  );
}

export async function checkToken(token: Token) {
  const result = await database.get(
    "SELECT COUNT(*) as count FROM tokens WHERE token = ?",
    token
  );
  return result.count === 1;
}

export async function getTokens() {
  return await database.all("SELECT * FROM tokens");
}

export async function registerPrefix(user: number, prefix: string) {
  await database.get(
    "INSERT INTO prefixes (user, prefix) VALUES (?, ?) ON CONFLICT DO NOTHING",
    user,
    prefix
  );
}

export async function getPrefixes(user: number) {
  return await database.all("SELECT prefix FROM prefixes WHERE user = ?", user);
}

export async function createComment(
  token: Token,
  deck: string,
  slide: string,
  markdown: string,
  html: string,
  location: string
): Promise<number> {
  const result = await database.get(
    "INSERT INTO comments (token, deck, slide, markdown, html, location, created) VALUES (?, ?, ?, ?, ?, ?, UNIXEPOCH()) ON CONFLICT DO NOTHING RETURNING id",
    token,
    deck,
    slide,
    markdown,
    html,
    location
  );
  return result.id;
}

export async function editComment(id: number, markdown: string, html: string) {
  return await database.get(
    "UPDATE comments SET markdown=?, html=? WHERE id=?",
    markdown,
    html,
    id
  );
}

export async function getComment(id: number) {
  return await database.get(
    "SELECT comments.id as id, comments.token as author, comments.deck as deck, comments.slide as slide, comments.markdown as markdown, comments.html, comments.created as created, comments.location as location, COUNT(votes.id) as votes FROM comments LEFT JOIN votes ON comments.id = votes.comment WHERE comments.id = ? GROUP BY comments.id",
    id
  );
}

export async function getComments(deck: string, slide: string | null = null) {
  if (slide) {
    return await database.all(
      "SELECT comments.id as id, comments.token as author, comments.deck as deck, comments.slide as slide, comments.markdown as markdown, comments.html as html, comments.created as created, comments.location as location, COUNT(votes.id) as votes FROM comments LEFT JOIN votes ON comments.id = votes.comment WHERE deck=? AND slide=? GROUP BY comments.id ORDER BY slide",
      [deck, slide]
    );
  } else {
    return await database.all(
      "SELECT comments.id as id, comments.token as author, comments.deck as deck, comments.slide as slide, comments.markdown as markdown, comments.html as html, comments.created as created, comments.location as location, COUNT(votes.id) as votes FROM comments LEFT JOIN votes ON comments.id = votes.comment WHERE deck=? GROUP BY comments.id ORDER BY slide",
      [deck]
    );
  }
}

export async function getCommentsByDeckPrefix(prefix: string) {
  return await database.all(
    "SELECT comments.id as id, comments.token as token, comments.deck as deck, comments.slide as slide, comments.markdown as markdown, comments.html as html, comments.created as created FROM comments WHERE deck LIKE ? || '%' ORDER BY deck",
    [prefix]
  );
}

export async function getAllComments() {
  return await database.all("SELECT * from comments");
}

export async function deleteComment(id: number) {
  return await database.run("DELETE FROM comments WHERE id=?", id);
}

export async function createAnswer(
  comment: number,
  markdown: string,
  html: string
) {
  return await database.get(
    "INSERT INTO answers (comment, markdown, html, created) VALUES (?,?,?, UNIXEPOCH()) ON CONFLICT DO NOTHING RETURNING id",
    comment,
    markdown,
    html
  );
}

export async function getAllAnswers() {
  return database.all("SELECT * FROM answers");
}

export async function getAnswers(comment: number) {
  return await database.all(
    "SELECT id, markdown, html, created FROM answers WHERE comment=?",
    comment
  );
}

export async function getAnswer(id: number) {
  return await database.get(
    "SELECT id, comment, markdown, html, created FROM answers WHERE id=?",
    id
  );
}

export async function deleteAnswer(answer: number) {
  await database.run("DELETE FROM answers WHERE id=?", answer);
}

export async function createVote(token: string, comment: number) {
  return await database.get(
    "INSERT INTO votes (token, comment) VALUES (?,?) RETURNING id",
    token,
    comment
  );
}

export async function getVote(token: string, comment: number) {
  return await database.get(
    "SELECT * FROM votes WHERE token=? AND comment=?",
    token,
    comment
  );
}

export async function countVotes(comment: number) {
  return await database.get(
    "SELECT COUNT(*) as count FROM votes WHERE comment=?",
    comment
  );
}

export async function retractVote(token: string, comment: number) {
  await database.run(
    "DELETE FROM votes WHERE token=? AND comment=?",
    token,
    comment
  );
}
