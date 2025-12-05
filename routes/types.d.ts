import { Session } from "express-session";
import { Request } from "express";

declare module "express-session" {
  interface Session {
    user: number;
    token?: string;
  }
}

declare module "express" {
  interface Request {
    userid?: number;
    username?: string;
    email?: string;
    roles?: string[];
    authToken?: string;
  }
}
