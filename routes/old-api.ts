import { NextFunction, Request, Response, Router, json } from "express";

import showdown from "showdown";

const converter = new showdown.Converter();

import * as database from "../database";

import { ulid } from "ulid";

import argon2 from "argon2";

import * as mailer from "../mail";
import {
  addLoginToken,
  checkPrefix,
  getLogin,
  hasAccess,
  editComment,
  createComment,
} from "./common";

const router: Router = Router();

router.use(json({ type: "*/*" }));

function requireAuthorization(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) {
    return res.status(403).json({ error: "No Bearer token supplied." }).end();
  }
  const token = auth.substring("Bearer ".length);
  if (token === "") {
    return res.status(403).json({ error: "Bearer token is empty." }).end();
  }
  req.authToken = token;
  next();
}

async function queryToken(token: string) {
  const exists = await database.checkToken(token);
  if (!exists) {
    await database.archiveToken(token);
  }
}

router.get("/", function (req: Request, res: Response, next: NextFunction) {
  return res.render("api");
});

router.get(
  "/token",
  async function (req: Request, res: Response, next: NextFunction) {
    try {
      let token = undefined;
      let exists = false;
      do {
        token = ulid();
        exists = await database.checkToken(token);
      } while (exists);
      await database.archiveToken(token);
      return res
        .status(200)
        .json({ random: token, admin: null, authorized: null })
        .end();
    } catch (error) {
      console.error(error);
      return res.status(500).end();
    }
  }
);

router.put(
  "/login",
  async function (req: Request, res: Response, next: NextFunction) {
    const username = req.body.login;
    const password = req.body.password;
    const deck = req.body.deck;
    const user = await database.getUser(username);
    if (!user) {
      return res.status(403).end();
    }
    const test = await argon2.verify(user.password, password);
    if (!test) {
      return res.status(403).end();
    }
    const isAdmin = checkPrefix(deck, user);
    if (!isAdmin) {
      return res.status(403).end();
    }
    const token = ulid();
    addLoginToken(token, username);
    return res.status(200).json({ admin: token }).end();
  }
);

router.put(
  "/comments",
  async function (req: Request, res: Response, next: NextFunction) {
    const deck = req.body.deck;
    const slide = req.body.slide;
    const token = req.body.token;
    if (!deck) {
      return res.status(422).end();
    }
    let comments = undefined;
    if (slide) {
      comments = await database.getComments(deck, slide);
    } else {
      comments = await database.getComments(deck);
    }
    for (const comment of comments) {
      const didVote = await database.getVote(token, comment.id);
      comment.didvote = !!didVote;
      const answers = await database.getAnswers(comment.id);
      comment.answers = answers;
    }
    if (comments && comments.length > 0) {
      return res.status(200).json(comments).end();
    } else {
      return res.status(200).json([]).end();
    }
  }
);

router.post(
  "/comments",
  async function (req: Request, res: Response, next: NextFunction) {
    const deck = req.body.deck;
    const slide = req.body.slide;
    const token = req.body.token;
    const markdown = req.body.markdown;
    const id = req.body.id;
    const location = req.body.location;
    if (!deck || !slide) {
      return res.status(422).end();
    }
    if (token && typeof token !== "string") {
      return res.status(422).end();
    }
    if (id && !token) {
      return res.status(403).end();
    }
    if (token) {
      queryToken(token);
    }
    try {
      if (id) {
        const comment = await editComment(id, token, markdown);
        return res.status(200).json(comment).end();
      } else {
        const comment = await createComment(
          deck,
          slide,
          token,
          markdown,
          location
        );
        return res.status(200).json(comment).end();
      }
    } catch (error) {
      console.error(error);
      if (typeof error === "number") {
        return res.status(error).end();
      }
      return res.status(500).end();
    }
  }
);

router.delete(
  "/comments",
  async function (req: Request, res: Response, next: NextFunction) {
    const key = req.body.key;
    const token = req.body.token;
    if (!key) {
      return res.status(422).end();
    }
    if (!token || token === "") {
      return res.status(403).end();
    }
    let commentNumber;
    try {
      commentNumber = parseInt(key);
    } catch (error) {
      return res.status(400).end();
    }
    const commentData = await database.getComment(commentNumber);
    if (!commentData) {
      return res.status(403).end();
    }
    const comment: FeedbackComment = {
      id: commentData.id,
      author: commentData.author,
      created: commentData.created,
      deck: commentData.deck,
      slide: commentData.slide,
      markdown: commentData.markdown,
      html: commentData.html,
      location: commentData.location,
    };
    let canDelete = hasAccess(comment, token);
    if (!canDelete) {
      return res.status(403).end();
    }
    await database.deleteComment(commentNumber);
    return res.status(200).end();
  }
);

router.put(
  "/vote",
  async function (req: Request, res: Response, next: NextFunction) {
    const comment = req.body.comment;
    const token = req.body.voter;
    if (!comment || !token) {
      return res.status(422).end();
    }
    queryToken(token);
    try {
      const commentNumber = parseInt(comment);
      const vote = await database.getVote(token, commentNumber);
      if (vote) {
        await database.retractVote(token, commentNumber);
      } else {
        await database.createVote(token, commentNumber);
      }
      return res.status(200).end();
    } catch (error) {
      console.error(error);
      return res
        .status(400)
        .json({ error: "Bad Request: Unable to identify comment" })
        .end();
    }
  }
);

router.post(
  "/answers",
  async function (req: Request, res: Response, next: NextFunction) {
    const comment = req.body.comment;
    const token = req.body.token;
    const answer = req.body.markdown;
    const link = req.body.link;
    const html = converter.makeHtml(answer);
    if (!comment) {
      return res.status(422).end();
    }
    try {
      const commentNumber = parseInt(comment);
      const commentData = await database.getComment(commentNumber);
      if (!commentData) {
        return res.status(404).end();
      }
      const username = getLogin(token);
      let owner = false;
      if (commentData.deck.startsWith(username)) {
        owner = true;
      }
      if (owner) {
        await database.createAnswer(commentNumber, answer, html);
        return res.status(200).end();
      } else {
        return res.status(403).end();
      }
    } catch (error) {
      console.error(error);
      return res.status(400).end();
    }
  }
);

router.delete(
  "/answers",
  async function (req: Request, res: Response, next: NextFunction) {
    const id = req.body.key;
    const token = req.body.token;
    const username = getLogin(token);
    if (!username) {
      return res.status(401).end();
    }
    try {
      const answerNumber = parseInt(id);
      const answerData = await database.getAnswer(answerNumber);
      if (answerData) {
        const commentNumber = answerData.comment;
        const commentData = await database.getComment(commentNumber);
        if (commentData) {
          const deck = commentData.deck;
          if (deck.startsWith(username)) {
            await database.deleteAnswer(answerNumber);
            return res.status(200).end();
          } else {
            return res.status(403).end();
          }
        } else {
          return res.status(404).end();
        }
      } else {
        return res.status(404).end();
      }
    } catch (error) {
      return res.status(400).end();
    }
  }
);

export default router;
