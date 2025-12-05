import * as database from "../database";
import showdown from "showdown";
const converter = new showdown.Converter();

const logins: [string, string][] = [];

export function addLoginToken(token: string, username: string) {
  logins.push([token, username]);
}

export function getLogin(token: string) {
  const item = logins.find(([usertoken, username]) => {
    if (usertoken === token) return true;
  });
  if (item) {
    return item[1];
  }
}

export async function checkPrefix(
  deck: string,
  user: FeedbackUser
): Promise<boolean> {
  const prefixes = await database.getPrefixes(user.id);
  let hasAccess = false;
  for (const prefix of prefixes) {
    if (deck.startsWith(prefix.prefix)) {
      hasAccess = true;
      break;
    }
  }
  return hasAccess;
}

export async function hasAccess(
  comment: FeedbackComment,
  token: string
): Promise<boolean> {
  if (comment.author === token) {
    return true;
  } else {
    const deck = comment.deck;
    const username = getLogin(token);
    if (username) {
      const user = await database.getUser(username);
      return await checkPrefix(deck, user);
    } else {
      return false;
    }
  }
}

export async function createComment(
  deck: string,
  slide: string,
  token: string | null,
  markdown: string,
  location: string
) {
  const html = converter.makeHtml(markdown);
  return await database.createComment(
    token,
    deck,
    slide,
    markdown,
    html,
    location
  );
}

export async function editComment(id: number, token: string, markdown: string) {
  const comment: FeedbackComment = await database.getComment(id);
  if (comment) {
    let canEdit = await hasAccess(comment, token);
    if (canEdit) {
      const html = converter.makeHtml(markdown);
      await database.editComment(comment.id, markdown, html);
      return comment.id;
    } else {
      throw 403;
    }
  } else {
    throw 404;
  }
}
