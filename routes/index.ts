import { json, NextFunction, Request, Response, Router } from "express";
import argon2 from "argon2";

import * as database from "../database";
import authenticate from "../auth";
import { ulid } from "ulid";
import { addLoginToken, checkPrefix } from "./common";

const router: Router = Router();

/* GET home page. */
router.get(
  "/",
  authenticate,
  async function (req: Request, res: Response, next: NextFunction) {
    if (req.session.user) {
      const view = { admin: false, decks: false };
      const decks = [];
      const users = [];
      const pending = [];
      if (req.username) {
        const comments = await database.getCommentsByDeckPrefix(req.username); //Ordered by deck-id
        let currentDeck = undefined;
        let currentSlide = undefined;
        view.decks = true;
        for (const comment of comments) {
          if (!currentDeck || comment.deck !== currentDeck.deckTitle) {
            const array: any[] = [];
            currentDeck = { deckTitle: comment.deck, slides: array };
            decks.push(currentDeck);
          }
          if (!currentSlide || comment.slide !== currentSlide.slideTitle) {
            const array: any[] = [];
            currentSlide = { slideTitle: comment.slide, comments: array };
            currentDeck.slides.push(currentSlide);
          }
          comment.isComment = true;
          currentSlide.comments.push(comment);
          const answers = await database.getAnswers(comment.id);
          for (const answer of answers) {
            answer.isComment = false;
            currentSlide.comments.push(answer);
          }
        }
        if (req.roles?.includes("admin")) {
          view.admin = true;
          {
            const result = await database.getUsers();
            for (const entry of result) {
              users.push(entry);
            }
          }
          {
            const result = await database.getPendingUsers();
            for (const entry of result) {
              pending.push(entry);
            }
          }
        }
        return res.render("dashboard", {
          title: "Decker Feedback Overview",
          view: view,
          decks: decks,
          users: users,
          pending: pending,
        });
      } else {
        return res.render("error", {
          message: "Nutzerdaten nicht gefunden",
          error: { status: 500 },
        });
      }
    }
    return res.render("index");
  }
);

router.get(
  "/register/:token",
  async function (req: Request, res: Response, next: NextFunction) {
    const token = req.params.token;
    const pending = await database.getPendingUser(token);
    if (!pending) {
      return res.render("error", {
        message: "Ungültiges Registrierungstoken",
        error: { status: 404 },
      });
    }
    return res.render("register", {
      title: "Decker Feedback Registrierung",
      username: pending.username,
      email: pending.email,
      token: pending.token,
    });
  }
);

router.post(
  "/register",
  async function (req: Request, res: Response, next: NextFunction) {
    const username = req.body.username;
    const email = req.body.email;
    const token = req.body.token;
    const password = req.body["a-password"];
    const confirm = req.body["b-password"];
    if (!username || !email || !token) {
      return res.render("error", {
        message: "Ungültige Anfrage",
        error: { status: 400 },
      });
    }
    if (password !== confirm) {
      return res.render("error", {
        message: "Passwörter stimmen nicht überein",
        error: { status: 400 },
      });
    }
    if (password.length < 8) {
      return res.render("error", {
        message: "Das Passwort sollte aus mindestens 8 Zeichen bestehen.",
        error: { status: 400 },
      });
    }
    const passwordHash = await argon2.hash(password);
    const user = await database.createUser(username, passwordHash, email);
    if (!user) {
      return res.render("error", {
        message:
          "Ihre Angaben waren korrekt, der Nutzer konnte jedoch nicht angelegt werden.",
        error: {
          status: 500,
        },
      });
    }
    await database.deleteReservation(token);
    return res.render("interim", {
      title: "Registrierung abgeschlossen",
    });
  }
);

router.get(
  "/profile/:username",
  authenticate,
  async function (req: Request, res: Response, next: NextFunction) {
    const username = req.params.username;
    if (
      req.session.user &&
      (req.username === username || req.roles?.includes("admin"))
    ) {
      const user = await database.getUser(username);
      return res.render("profile", { title: "Profilübersicht", user: user });
    } else {
      return res.render("error", {
        message: "Fehlende Berechtigung",
        error: { status: 401 },
      });
    }
  }
);

router.get(
  "/comments/:deck",
  authenticate,
  async function (req: Request, res: Response, next: NextFunction) {
    const deckID = req.params.deck;
    if (req.session.user) {
      if (req.username && req.userid) {
        const user = await database.getUser(req.userid);
        const access = checkPrefix(deckID, user);
        if (!access) {
          return res.render("error", {
            message: "Kein Zugriff auf diese Decks",
            error: { status: 401 },
          });
        }
        let currentDeck = undefined;
        const slides = [];
        let currentSlide = undefined;
        const comments = await database.getComments(deckID);
        for (const comment of comments) {
          if (!currentSlide || comment.slide !== currentSlide.slideTitle) {
            const array: any[] = [];
            currentSlide = { slideTitle: comment.slide, comments: array };
            slides.push(currentSlide);
          }
          comment.isComment = true;
          currentSlide.comments.push(comment);
          const answers = await database.getAnswers(comment.id);
          for (const answer of answers) {
            answer.isComment = false;
            currentSlide.comments.push(answer);
          }
        }
        return res.render("deck", {
          title: "Feedback zu " + deckID,
          deckID: deckID,
          slides: slides,
        });
      } else {
        return res.render("error");
      }
    }
    return res.render("index");
  }
);

router.post(
  "/login",
  async function (req: Request, res: Response, next: NextFunction) {
    const username = req.body.username;
    const password = req.body.password;
    const user = await database.getUser(username);
    if (user) {
      const verified = await argon2.verify(user.password, password);
      if (verified) {
        const token = ulid();
        addLoginToken(token, username);
        req.session.user = user.id;
        req.session.token = token;
        return res.redirect("/");
      }
    }
    return res.render("error", {
      message: "Fehlerhafte Logindaten",
      error: { status: 403 },
    });
  }
);

router.post(
  "/users",
  authenticate,
  async function (req: Request, res: Response, next: NextFunction) {
    if (!req.roles?.includes("admin")) {
      return res.render("error", {
        message: "Sie können keine Nutzer anlegen.",
        error: {
          status: 403,
        },
      });
    }
    const username = req.body["new-username"];
    const email = req.body["new-email"];
    console.log(username, email);
    if (username && email) {
      const registrationToken = ulid();
      const entry = await database.createPendingUser(
        username,
        email,
        registrationToken
      );
      if (!entry) {
        return res.render("error", {
          message: "Konnte Nutzer nicht anelgen: Interner Fehler.",
          error: {
            status: 500,
          },
        });
      } else {
        return res.redirect("/");
      }
    } else {
      return res.render("error", {
        message:
          "Konnte Nutzer nicht anlegen: Unzureichend viele Daten angegeben.",
        error: {
          status: 400,
        },
      });
    }
  }
);

export default router;
