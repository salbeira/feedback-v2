#!/usr/bin/env node

/**
 * Module dependencies.
 */

import * as database from "./database";
import config from "./config.json";

const app = require("./app");
const debug = require("debug")("feedback-rest:server");
const http = require("http");
/**
 * Get port from environment and store in Express.
 */

export const port = normalizePort(process.env.PORT || "3000");
app.set("port", port);

/**
 * Create HTTP server.
 */

export const server = http.createServer(app);

/**
 * Listen on provided port, on all network interfaces.
 */

server.listen(port);
server.on("error", onError);
server.on("listening", onListening);

/**
 * Normalize a port into a number, string, or false.
 */

function normalizePort(val: string) {
  var port = parseInt(val, 10);

  if (isNaN(port)) {
    // named pipe
    return val;
  }

  if (port >= 0) {
    // port number
    return port;
  }

  return false;
}

interface Error {
  syscall: string;
  code: string;
}

/**
 * Event listener for HTTP server "error" event.
 */

function onError(error: Error) {
  if (error.syscall !== "listen") {
    throw error;
  }

  var bind = typeof port === "string" ? "Pipe " + port : "Port " + port;

  // handle specific listen errors with friendly messages
  switch (error.code) {
    case "EACCES":
      console.error(bind + " requires elevated privileges");
      process.exit(1);
      break;
    case "EADDRINUSE":
      console.error(bind + " is already in use");
      process.exit(1);
      break;
    default:
      throw error;
  }
}

/**
 * Event listener for HTTP server "listening" event.
 */

function onListening() {
  var addr = server.address();
  var bind = typeof addr === "string" ? "pipe " + addr : "port " + addr.port;
  setupDatabase();
  debug("Listening on " + bind);
}

async function setupDatabase() {
  console.log("[DATABASE] Starting Setup");
  await database.open(config.db_file);
  await database.setup();
}
