import express from "express";

import * as database from "./database";

export default async function authenticate(
  request: express.Request,
  response: express.Response,
  next: express.NextFunction
) {
  if (request.session && request.session.user) {
    try {
      const account = await database.getUser(request.session.user);
      request.userid = account.id;
      request.username = account.username;
      request.email = account.email;
      request.roles = await database.getRoles(account);
    } catch (error) {
      request.username = undefined;
      request.email = undefined;
    } finally {
      return next();
    }
  }
  return next();
}
