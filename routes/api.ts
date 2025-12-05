import { NextFunction, Request, Response, Router } from "express";

import showdown from "showdown";

const converter = new showdown.Converter();

import * as database from "../database";

import { ulid } from "ulid";

import argon2 from "argon2";
import {
  addLoginToken,
  checkPrefix,
  createComment,
  editComment,
  getLogin,
  hasAccess,
} from "./common";

const router: Router = Router();

function requireAuthorization(req: Request, res: Response, next: NextFunction) {
  if (req.session.token) {
    req.authToken = req.session.token;
    return next();
  }
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) {
    return res.status(403).json({ error: "No Bearer token supplied." }).end();
  }
  const token = auth.substring("Bearer ".length);
  if (token === "") {
    return res.status(403).json({ error: "Bearer token is empty." }).end();
  }
  req.authToken = token;
  return next();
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

router.post(
  "/session",
  async function (req: Request, res: Response, next: NextFunction) {
    const username = req.body.login;
    const password = req.body.password;
    const deck = req.body.deck;
    const user = await database.getUser(username);
    if (!user) {
      return res.status(403).end();
    }
    const canLogin = await checkPrefix(deck, user);
    if (!canLogin) {
      return res.status(403).end();
    }
    const test = await argon2.verify(user.password, password);
    if (!test) {
      return res.status(403).end();
    }
    const token = ulid();
    addLoginToken(token, username);
    return res.status(200).json({ admin: token }).end();
  }
);

router.post(
  "/comments/:deck/:slide",
  requireAuthorization,
  async function (req: Request, res: Response, next: NextFunction) {
    const deck = req.params.deck;
    const slide = req.params.slide;
    const token = req.authToken;
    const comment = req.body.comment;
    const location = req.body.location;
    const id = req.body.id;
    if (!deck || !slide) {
      return res.status(400).end();
    }
    if (!token) {
      return res.status(500).end();
    }
    try {
      if (id) {
        await editComment(id, token, comment);
        return res.status(200).json(id).end();
      } else {
        const id = await createComment(deck, slide, token, comment, location);
        return res.status(200).json(id).end();
      }
    } catch (error) {
      if (typeof error === "number") {
        return res.status(error).end();
      }
      return res.status(500).end();
    }
  }
);

router.put(
  "/comments/:comment",
  requireAuthorization,
  async function (req: Request, res: Response, next: NextFunction) {
    const id = req.params.comment;
    const token = req.authToken;
    const comment = req.body.comment;
    console.log(id, token, comment);
    if (!comment) {
      return res.status(400).end();
    }
    if (!token) {
      return res.status(403).end();
    }
    try {
      const idNumber = parseInt(id);
      await editComment(idNumber, token, comment);
      return res.status(200).json(id).end();
    } catch (error) {
      if (typeof error === "number") {
        return res.status(error).end();
      } else {
        console.error(error);
        return res.status(500).end();
      }
    }
  }
);

router.get(
  "/comments/:deck",
  requireAuthorization,
  async function (req: Request, res: Response, next: NextFunction) {
    const auth = req.authToken;
    if (!auth) {
      return res.status(500).end();
    }
    const deck = req.params.deck;
    const comments = await database.getComments(deck);
    for (const comment of comments) {
      const didVote = await database.getVote(auth, comment.id);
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

router.get(
  "/comments/:deck/:slide",
  requireAuthorization,
  async function (req: Request, res: Response, next: NextFunction) {
    const auth = req.authToken;
    if (!auth) {
      return res.status(500).end();
    }
    const deck = req.params.deck;
    const slide = req.params.slide;
    const comments = await database.getComments(deck, slide);
    for (const comment of comments) {
      const didVote = await database.getVote(auth, comment.id);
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

router.delete(
  "/comments/:comment",
  requireAuthorization,
  async function (req: Request, res: Response, next: NextFunction) {
    const comment = req.params.comment;
    const token = req.authToken;
    let commentNumber;
    try {
      commentNumber = parseInt(comment);
    } catch (error) {
      return res.status(400).end();
    }
    if (!token || token === "") {
      return res.status(403).end();
    }
    const commentData = await database.getComment(commentNumber);
    let canDelete = hasAccess(commentData, token);
    if (!canDelete) {
      return res.status(403).end();
    }
    await database.deleteComment(commentNumber);
    return res.status(200).end();
  }
);

router.post(
  "/votes/:comment",
  requireAuthorization,
  async function (req: Request, res: Response, next: NextFunction) {
    const comment = req.params.comment;
    const token = req.body.voter;
    if (!token) {
      return res
        .status(400)
        .json({ error: "Bad Request: No voter specified" })
        .end();
    }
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
  requireAuthorization,
  async function (req: Request, res: Response, next: NextFunction) {
    const auth = req.authToken;
    if (!auth) {
      return res.status(500).end();
    }
    const username = getLogin(auth);
    if (!username) {
      return res.status(500).end();
    }
    const user = await database.getUser(username);
    if (!user) {
      return res.status(500).end();
    }
    const comment = req.body.comment;
    const answer = req.body.markdown;
    const html = converter.makeHtml(answer);
    try {
      const commentNumber = parseInt(comment);
      const commentData = await database.getComment(commentNumber);
      if (commentData) {
        const deck = commentData.deck;
        const access = await checkPrefix(deck, user);
        if (access) {
          await database.createAnswer(commentNumber, answer, html);
        } else {
          return res.status(403).end();
        }
      } else {
        return res.status(404).end();
      }
      return res.status(200).end();
    } catch (error) {
      return res.status(400).end();
    }
  }
);

router.delete(
  "/answers/:answer",
  requireAuthorization,
  async function (req: Request, res: Response, next: NextFunction) {
    const answer = req.params.answer;
    const token = req.authToken;
    if (!token) {
      return res.status(400).end();
    }
    const login = getLogin(token);
    if (!login) {
      return res.status(401).end();
    }
    const user = await database.getUser(login);
    if (!user) {
      return res.status(500).end();
    }
    try {
      const answerNumber = parseInt(answer);
      const answerData = await database.getAnswer(answerNumber);
      if (!answerData) {
        return res.status(404).end();
      }
      const comment = await database.getComment(answerData.comment);
      if (!comment) {
        return res.status(500).end();
      }
      const access = await checkPrefix(comment.deck, user);
      if (access) {
        await database.deleteAnswer(answerNumber);
        return res.status(200).end();
      } else {
        return res.status(403).end();
      }
    } catch (error) {
      return res.status(400).end();
    }
  }
);

export default router;
