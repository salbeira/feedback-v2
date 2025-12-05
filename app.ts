import createError from "http-errors";
import express from "express";
import { join } from "path";
import cookieParser from "cookie-parser";
import logger from "morgan";

import indexRouter from "./routes/index";
import api1Router from "./routes/old-api";
import api2Router from "./routes/api";

import session from "express-session";

import cors from "cors";

var app = express();

// view engine setup
app.set("views", join(__dirname, "../views"));
app.set("view engine", "pug");

app.use(logger("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(join(__dirname, "../public")));
app.use(
  session({
    secret: "F4TK46QVP2Q63DK1",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: false,
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 24 * 30,
    },
    store: new session.MemoryStore(),
  })
);

app.use("/", indexRouter);
app.use("/api/v1", cors(), api1Router);
app.use("/api/v2", cors(), api2Router);

// catch 404 and forward to error handler
app.use(function (req, res, next) {
  next(createError(404));
});

interface Error {
  message?: string;
  status?: number;
}

// error handler
app.use(function (
  err: Error,
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  // set locals, only providing error in development
  res.locals.message = err.message;
  res.locals.error = req.app.get("env") === "development" ? err : {};

  // render the error page
  res.status(err.status || 500);
  res.render("error");
});

module.exports = app;
