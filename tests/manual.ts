import * as database from "../database";
import * as localServer from "../server";
import argon2 from "argon2";

const server = { port: 8081 };

import V1Client from "../api-client";

async function testDatabase() {
  const firstUser = await database.createUser(
    "test",
    await argon2.hash("test"),
    "test@test.test"
  );
  if (!firstUser) {
    throw new Error("[TEST FAILED] firstUser was not created");
  } else {
    console.log("[TEST SUCCESS] User test was created.");
  }
  const get = await database.getUser(firstUser.id);
  if (!get || !(get.email === "test@test.test")) {
    throw new Error("[TEST FAILED] inserted user unavailable or wrong");
  } else {
    console.log("[TEST SUCCESS] User test was retrieved.");
  }
  const firstComment = await database.createComment(
    "test",
    "test",
    "test",
    "*test*",
    "<em>test</em>",
    "localhost"
  );
  const secondComment = await database.createComment(
    "test",
    "test",
    "test",
    "**test two**",
    "<strong>test two</strong>",
    "localhost"
  );
  if (!firstComment || !secondComment) {
    throw new Error("[TEST FAILED] comments were not created");
  } else {
    console.log("[TEST SUCCESS] comments created");
  }
  const comments = await database.getComments("test", "test");
  if (!comments || comments.length < 1) {
    throw new Error("[TEST FAILED] inserted comment unavailable or wrong");
  } else {
    console.log("[TEST SUCCESS] comments retrieved");
  }
  const firstAnswer = await database.createAnswer(
    firstComment,
    "*test*",
    "<em>test</em>"
  );
  if (!firstAnswer) {
    throw new Error("[TEST FAILED] inserted answer unavailable or wrong");
  } else {
    console.log("[TEST SUCCESS] answer created");
  }
  const firstVote = await database.createVote("test", firstComment);
  if (!firstVote) {
    throw new Error("[TEST FAILED] inserted vote unavailable or wrong");
  } else {
    console.log("[TEST SUCCESS] vote created");
  }
  const secondVote = await database.createVote("tast", firstComment);
  const test = await database.all(
    "SELECT comments.id as id, comments.token as token, comments.deck as deck, comments.slide as slide, comments.markdown as markdown, comments.html as html, comments.created as created, COUNT(votes.id) as votes FROM comments LEFT JOIN votes ON comments.id = votes.comment WHERE deck=? AND slide=? GROUP BY comments.id",
    ["test", "test"]
  );
  console.log("--- TEST ---");
  //console.log(test);
  //console.log("--- TEST ---");
  const answers = await database.getAnswers(firstComment);
  //console.log(answers);
  await database.deleteComment(firstComment);
  const noAnswers = await database.getAnswers(firstComment);
  //console.log(noAnswers);
  const allComments = await database.getCommentsByDeckPrefix("test");
  //console.log(allComments);
}

async function get(endpoint: string) {
  try {
    const response = await fetch(`http://localhost:${server.port}${endpoint}`);
    return response;
  } catch (error) {
    console.error("[ERROR] Can not GET:", endpoint);
  }
}

async function post(endpoint: string, body: string) {
  try {
    const response = await fetch(`http://localhost:${server.port}${endpoint}`, {
      method: "POST",
      body: body,
    });
    return response;
  } catch (error) {
    console.error("[ERROR] Can not POST to:", endpoint);
    console.error("[ERROR] Data transmitted:", body);
  }
}

async function put(endpoint: string, body: string) {
  try {
    const response = await fetch(`http://localhost:${server.port}${endpoint}`, {
      method: "PUT",
      body: body,
    });
    return response;
  } catch (error) {
    console.error("[ERROR] Can not PUT to:", endpoint);
    console.error("[ERROR] Data transmitted:", body);
  }
}

async function del(endpoint: string, body: string) {
  try {
    const response = await fetch(`http://localhost:${server.port}${endpoint}`, {
      method: "DELETE",
      body: body,
    });
    return response;
  } catch (error) {
    console.error("[ERROR] Can not DELETE:", endpoint);
    console.error("[ERROR] Data transmitted:", body);
  }
}

async function testV1API(prefix: string) {
  console.log("--- Testing Basic Functions ---");
  let token = undefined;
  let comment: number | undefined = undefined;
  {
    console.log("\x1b[33m[TEST]\x1b[0m GET: Random token");
    const response = await get(prefix + "/token");
    if (response && response.ok) {
      const json = await response.json();
      if (json.random) {
        console.log("\x1b[32m[SUCCESS]\x1b[0m GET /token");
        console.log(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
        console.log("\x1b[34m[INFO]\x1b[0m", json);
        token = json.random;
      } else {
        console.error("\x1b[31m[FAILED]\x1b[0m GET /token: random unavailable");
        console.log(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
        console.log("\x1b[34m[INFO]\x1b[0m", json);
        return;
      }
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m GET /token: bad response");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const deck = "test-deck";
    const slide = "test-slide";
    const markdown = "Test Markdown";
    const id = undefined;
    const location = "localhost";
    const data = { deck, slide, token, markdown, id, location };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Comment");
    const response = await post(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      const json = await response.json();
      console.log("\x1b[32m[SUCCESS]\x1b[0m POST /comments");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
      console.log(`\x1b[34m[INFO]\x1b[0m json:`, json);
      comment = json;
    } else {
      console.log("\x1b[31m[FAILED]\x1b[0m POST /comments");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      console.log(response);
    }
  }
  {
    const deck = "test-deck";
    const slide = undefined;
    const data = { deck, slide, token };
    console.log(
      "\x1b[33m[TEST]\x1b[0m PUT: Retrieve comment list for entire deck"
    );
    const response = await put(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      const json = await response.json();
      const ids = json.map((entry: any) => entry.id);
      if (ids.includes(comment)) {
        console.log(
          "\x1b[32m[SUCCESS]\x1b[0m PUT /comments (test-deck, undefined)"
        );
        console.log(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
        console.log(`\x1b[34m[INFO]\x1b[0m ids: [${ids.join(", ")}]`);
      } else {
        console.error(
          "\x1b[31m[FAILED]\x1b[0m PUT /comments (test-deck, undefined)"
        );
        console.error(
          `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
        );
        console.error(
          `\x1b[34m[INFO]\x1b[0m required comment: ${comment}, ids: [${ids.join(
            ", "
          )}]`
        );
        return;
      }
    } else {
      console.error(
        "\x1b[31m[FAILED]\x1b[0m PUT /comments (test-deck, undefined)"
      );
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const deck = "test-deck";
    const slide = "test-slide";
    const data = { deck, slide, token };
    console.log("\x1b[33m[TEST]\x1b[0m PUT: Retrieve comment list for slide");
    const response = await put(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      const json = await response.json();
      const ids = json.map((entry: any) => entry.id);
      if (ids.includes(comment)) {
        console.log(
          "\x1b[32m[SUCCESS]\x1b[0m PUT /comments (test-deck, undefined)"
        );
        console.log(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
        console.log(`\x1b[34m[INFO]\x1b[0m ids: [${ids.join(", ")}]`);
      } else {
        console.error(
          "\x1b[31m[FAILED]\x1b[0m PUT /comments (test-deck, undefined)"
        );
        console.error(
          `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
        );
        console.error(`\x1b[34m[INFO]\x1b[0m ids: [${ids.join(", ")}]`);
        return;
      }
    } else {
      console.error(
        "\x1b[31m[FAILED]\x1b[0m PUT /comments (test-deck, test-slide)"
      );
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const data = { key: comment, token };
    console.log("\x1b[33m[TEST]\x1b[0m DELETE: Delete recently added comment");
    const response = await del(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m DELETE /comments", comment);
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m DELETE /comments", comment);
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const deck = "test-deck";
    const slide = "test-slide";
    const data = { deck, slide, token };
    console.log(
      "\x1b[33m[TEST]\x1b[0m PUT: Retrieve comment list without deleted"
    );
    const response = await put(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      const json = await response.json();
      const ids = json.map((entry: any) => entry.id);
      if (!ids.includes(comment)) {
        console.log(
          "\x1b[32m[SUCCESS]\x1b[0m PUT /comments does not include deleted comment"
        );
        console.log(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
        console.log(`\x1b[34m[INFO]\x1b[0m ids: [${ids.join(", ")}]`);
      } else {
        console.error(
          "\x1b[31m[FAILED]\x1b[0m PUT /comments includes deleted comment"
        );
        console.error(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
        console.error(`\x1b[34m[INFO]\x1b[0m ids: [${ids.join(", ")}]`);
        return;
      }
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m PUT /comments: bad response");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  console.log("--- Testing Editing and Voting ---");
  let comment1 = undefined;
  let comment2 = undefined;
  {
    const deck = "test-deck";
    const slide = "test-slide-1";
    const markdown = "Test Comment 1";
    const id = undefined;
    const location = "localhost";
    const data = { deck, slide, token, markdown, id, location };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Comment 1");
    const response = await post(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      const json = await response.json();
      console.log(
        "\x1b[32m[SUCCESS]\x1b[0m POST /comments (test-deck, test-slide-1)",
        json
      );
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
      comment1 = json;
    } else {
      console.error(
        "\x1b[31m[FAILED]\x1b[0m POST /comments (test-deck, test-slide-1)"
      );
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const deck = "test-deck";
    const slide = "test-slide-2";
    const markdown = "Test Comment 2";
    const id = undefined;
    const location = "localhost";
    const data = { deck, slide, token, markdown, id, location };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Comment 2");
    const response = await post(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      const json = await response.json();
      console.log(
        "\x1b[32m[SUCCESS]\x1b[0m POST /comments (test-deck, test-slide-2)",
        json
      );
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
      comment2 = json;
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m POST /comments");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const deck = "test-deck";
    const slide = "test-slide-2";
    const markdown = "Test Comment Edited 2";
    const id = comment2;
    const location = "localhost";
    const data = { deck, slide, token, markdown, id, location };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Edit Comment 2");
    const response = await post(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      const json = await response.json();
      if (json === id) {
        console.log("\x1b[32m[SUCCESS]\x1b[0m POST /comments returned same id");
        console.log(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
      } else {
        console.error(
          "\x1b[31m[FAILED]\x1b[0m POST /comments returned different id"
        );
        console.error(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
        return;
      }
    } else {
      console.error(`\x1b[31m[FAILED]\x1b[0m POST /comments: bad response`);
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const deck = "test-deck";
    const slide = undefined;
    const data = { deck, slide, token };
    console.log("\x1b[33m[TEST]\x1b[0m PUT: Retrieve both comments");
    const response = await put(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      const json = await response.json();
      const ids = json.map((entry: any) => entry.id);
      if (ids.includes(comment1) && ids.includes(comment2)) {
        console.log(
          "\x1b[32m[SUCCESS]\x1b[0m PUT /comments (test-deck, undefined)"
        );
        console.log(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
        console.log(`\x1b[34m[INFO]\x1b[0m ids: [${ids.join(", ")}]`);
      } else {
        console.error(
          "\x1b[31m[FAILED]\x1b[0m PUT /comments (test-deck, undefined)"
        );
        console.error(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
        console.error(`\x1b[34m[INFO]\x1b[0m ids: [${ids.join(", ")}]`);
        return;
      }
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m PUT /comments: bad response");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const data = { comment: comment1, voter: token };
    console.log("\x1b[33m[TEST]\x1b[0m PUT: Upvote comment");
    const response = await put(prefix + "/vote", JSON.stringify(data));
    if (response && response.ok) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m PUT /vote");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m PUT /vote: bad response");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const deck = "test-deck";
    const slide = undefined;
    const data = { deck, slide, token };
    const response = await put(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      const json = await response.json();
      const comment = json.find((entry: any) => entry.id === comment1);
      if (comment.votes === 1) {
        console.log("\x1b[32m[SUCCESS]\x1b[0m PUT /comments: votes === 1");
      } else {
        console.error("\x1b[31m[FAILED]\x1b[0m PUT /comments: votes !== 1");
        return;
      }
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m PUT /comments: bad response");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const data = { comment: comment1, voter: token };
    console.log("\x1b[33m[TEST]\x1b[0m PUT: Retract upvote");
    const response = await put(prefix + "/vote", JSON.stringify(data));
    if (response && response.ok) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m PUT /vote");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m PUT /vote: bad response");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const deck = "test-deck";
    const slide = undefined;
    const data = { deck, slide, token };
    const response = await put(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      const json = await response.json();
      const comment = json.find((entry: any) => entry.id === comment1);
      if (comment.votes === 0) {
        console.log("\x1b[32m[SUCCESS]\x1b[0m PUT /comments: votes === 0");
        console.log(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
      } else {
        console.error("\x1b[31m[FAILED]\x1b[0m PUT /comments: votes !== 0");
        return;
      }
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m PUT /comments: bad response");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  console.log("--- Testing Admin Functions ---");
  let admin = undefined;
  {
    const username = "test";
    const password = "test";
    const deck = "test-deck";
    const data = { login: username, password, deck };
    console.log("\x1b[33m[TEST]\x1b[0m Login");
    const response = await put(prefix + "/login", JSON.stringify(data));
    if (response && response.ok) {
      const json = await response.json();
      if (json.admin) {
        console.log("\x1b[32m[SUCCESS]\x1b[0m PUT /login");
        console.log(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
        console.log("\x1b[34m[INFO]\x1b[0m", json);
        admin = json.admin;
      } else {
        console.error("\x1b[31m[FAILED]\x1b[0m PUT /login: no admin token");
        console.log(
          `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
        );
        console.log("\x1b[34m[INFO]\x1b[0m", json);
      }
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m PUT /login: bad response");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const deck = "test-answer-deck";
    const slide = "test-slide";
    const markdown = "Question to Answer";
    const id = undefined;
    const location = "localhost";
    const data = { deck, slide, token, markdown, id, location };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Question");
    const response = await post(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      const json = await response.json();
      console.log("\x1b[32m[SUCCESS]\x1b[0m POST /comments");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}: ${json}`
      );
      comment = json;
    } else {
      console.error(`\x1b[31m[FAILED]\x1b[0m POST /comments: bad response`);
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const markdown = "Answer Text";
    const link = undefined;
    const data = { comment: comment, token: admin, markdown, link };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Answer");
    const response = await post(prefix + "/answers", JSON.stringify(data));
    if (response && response.ok) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m POST /answers");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m POST /answers: bad response");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  let answer = undefined;
  {
    const deck = "test-answer-deck";
    const slide = undefined;
    const data = { deck, slide, token };
    console.log("\x1b[33m[TEST]\x1b[0m PUT: Question must have one answer.");
    const response = await put(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      const json = await response.json();
      const found = json.find((entry: any) => entry.id === comment);
      if (found && found.answers.length === 1) {
        console.log(
          "\x1b[32m[SUCCESS]\x1b[0m PUT /comments: answers.legnth === 1"
        );
        console.log(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
        answer = found.answers[0];
      } else {
        console.error(
          "\x1b[31m[FAILED]\x1b[0m PUT /comments: answers.legnth !== 1"
        );
        console.log(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
        return;
      }
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m PUT /comments: bad response");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    console.log("\x1b[33m[TEST]\x1b[0m DELETE answer");
    const data = { key: answer.id, token: admin };
    const response = await del(prefix + "/answers", JSON.stringify(data));
    if (response && response.ok) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m DELETE /answers");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m DELETE /answers: bad response");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const deck = "test-answer-deck";
    const slide = undefined;
    const data = { deck, slide, token };
    console.log("\x1b[33m[TEST]\x1b[0m PUT: Question must have an answer.");
    const response = await put(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      const json = await response.json();
      const found = json.find((entry: any) => entry.id === comment);
      if (found && found.answers.length === 0) {
        console.log(
          "\x1b[32m[SUCCESS]\x1b[0m PUT /comments: answers.legnth === 0"
        );
        console.log(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
      } else {
        console.error(
          "\x1b[31m[FAILED]\x1b[0m PUT /comments: answers.legnth !== 0"
        );
        console.log(
          `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
        );
        return;
      }
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m PUT /comments: bad response");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  console.log("--- Testing Failures ---");
  {
    const deck = "test-deck";
    const markdown = "Test Markdown";
    const id = undefined;
    const location = "localhost";
    const data = { deck, token, markdown, id, location };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Missing Slide");
    const response = await post(prefix + "/comments", JSON.stringify(data));
    if (response && !response.ok && response.status === 422) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m POST /comments rejected with 422");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.log("\x1b[31m[FAILED]\x1b[0m POST /comments didn't return a 422");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const slide = "test-slide";
    const markdown = "Test Markdown";
    const id = undefined;
    const location = "localhost";
    const data = { slide, token, markdown, id, location };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Missing Deck");
    const response = await post(prefix + "/comments", JSON.stringify(data));
    if (response && !response.ok && response.status === 422) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m POST /comments rejected with 422");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error(
        "\x1b[31m[FAILED]\x1b[0m POST /comments didn't return a 422"
      );
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const deck = "test-deck";
    const slide = "test-slide";
    const markdown = "Test Markdown";
    const id = undefined;
    const location = "localhost";
    const data = { deck, slide, markdown, id, location };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Missing Token");
    const response = await post(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m POST /comments accepted");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
      const json = await response.json();
      console.log(`\x1b[34m[INFO]\x1b[0m ${json}`);
      comment = json;
    } else {
      console.log("\x1b[31m[FAILED]\x1b[0m POST /comments: bad response");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const deck = "test-deck";
    const slide = "test-slide";
    const markdown = "Test Markdown";
    const id = undefined;
    const location = "localhost";
    const data = { deck, slide, token: "123456", markdown, id, location };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Fake Token: string");
    const response = await post(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m POST /comments accepted");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
      const json = await response.json();
      console.log(`\x1b[34m[INFO]\x1b[0m ${json}`);
      comment = json;
    } else {
      console.log("\x1b[31m[FAILED]\x1b[0m POST /comments: bad response");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const deck = "test-deck";
    const slide = "test-slide";
    const markdown = "Test Markdown";
    const id = undefined;
    const location = "localhost";
    const data = { deck, slide, token: 123456, markdown, id, location };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Fake Token: number");
    const response = await post(prefix + "/comments", JSON.stringify(data));
    if (response && !response.ok && response.status === 422) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m POST /comments rejected with 422");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error(
        "\x1b[31m[FAILED]\x1b[0m POST /comments didn't return a 422"
      );
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const deck = "test-deck";
    const slide = "test-slide";
    const data = { deck, slide };
    console.log("\x1b[33m[TEST]\x1b[0m POST: No Markdown, Minimal Context");
    const response = await post(prefix + "/comments", JSON.stringify(data));
    if (response && response.ok) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m POST /comments");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m POST /comments: bad response");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const data = { voter: token };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Voter: Missing Comment");
    const response = await put(prefix + "/vote", JSON.stringify(data));
    if (response && !response.ok && response.status === 422) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m PUT /vote rejected");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m PUT /vote accepted");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const data = { comment: comment };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Voter: Missing Token");
    const response = await put(prefix + "/vote", JSON.stringify(data));
    if (response && !response.ok && response.status === 422) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m PUT /vote rejected");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m PUT /vote accepted");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const data = { token: "123456", comment: comment };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Voter: Fake Token");
    const response = await put(prefix + "/vote", JSON.stringify(data));
    if (response && !response.ok && response.status === 422) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m PUT /vote rejected");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m PUT /vote accepted");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    console.log("\x1b[33m[TEST]\x1b[0m POST: Voter: Empty Body");
    const response = await put(prefix + "/vote", JSON.stringify({}));
    if (response && !response.ok && response.status === 422) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m PUT /vote rejected");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m PUT /vote accepted");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const data = { key: -1, token };
    console.log("\x1b[33m[TEST]\x1b[0m DELETE: Delete non-existant comment");
    const response = await del(prefix + "/comments", JSON.stringify(data));
    if (response && !response.ok && response.status === 403) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m DELETE /comments rejected");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m DELETE /comments");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const data = { key: comment };
    console.log("\x1b[33m[TEST]\x1b[0m DELETE: Missing token");
    const response = await del(prefix + "/comments", JSON.stringify(data));
    if (response && !response.ok && response.status === 403) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m DELETE /comments rejected");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m DELETE /comments");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const data = { token: token };
    console.log("\x1b[33m[TEST]\x1b[0m DELETE: Missing comment");
    const response = await del(prefix + "/comments", JSON.stringify(data));
    if (response && !response.ok && response.status === 422) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m DELETE /comments rejected");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m DELETE /comments");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const data = {};
    console.log("\x1b[33m[TEST]\x1b[0m DELETE: Missing comment");
    const response = await del(prefix + "/comments", JSON.stringify(data));
    if (response && !response.ok && response.status === 422) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m DELETE /comments rejected");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m DELETE /comments");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const markdown = "Answer Text";
    const data = { comment: comment, token: token, markdown };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Answer with non-admin token");
    const response = await post(prefix + "/answers", JSON.stringify(data));
    if (response && !response.ok && response.status === 403) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m POST /answers forbidden");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m POST /answers: bad response");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const data = { comment: comment, token: admin };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Answer without markdown");
    const response = await post(prefix + "/answers", JSON.stringify(data));
    if (response && response.ok) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m POST /answers accepted");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m POST /answers: bad response");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const markdown = "Answer Text";
    const data = { comment: comment, token: token, markdown };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Answer with non-admin token");
    const response = await post(prefix + "/answers", JSON.stringify(data));
    if (response && !response.ok && response.status === 403) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m POST /answers forbidden");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m POST /answers: bad response");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
  {
    const markdown = "Answer Text";
    const data = { token: admin, markdown };
    console.log("\x1b[33m[TEST]\x1b[0m POST: Answer with missing comment id");
    const response = await post(prefix + "/answers", JSON.stringify(data));
    if (response && !response.ok && response.status === 422) {
      console.log("\x1b[32m[SUCCESS]\x1b[0m POST /answers rejected");
      console.log(
        `\x1b[34m[INFO]\x1b[0m ${response.status}: ${response.statusText}`
      );
    } else {
      console.error("\x1b[31m[FAILED]\x1b[0m POST /answers: bad response");
      console.error(
        `\x1b[34m[INFO]\x1b[0m ${response?.status}: ${response?.statusText}`
      );
      return;
    }
  }
}

async function testV1APIClient() {
  const client = new V1Client(`http://localhost:${server.port}`);
  const token = await client.getToken("test-deck");
  console.log(token);
  console.log(
    await client.submitComment(
      "test-deck",
      "test-slide",
      token.random,
      "Test Markdonw",
      undefined,
      undefined
    )
  );
}

async function runTests() {
  // await testDatabase();
  await testV1API("");
  if (typeof localServer.port === "number") {
    server.port = localServer.port;
    console.log(
      `\x1b[35m--- Now Testing API reachable under: ${server.port} ---\x1b[0m`
    );
    await testV1API("/api/v1");
  }
  //  await testV1APIClient();
  localServer.server.close();
}

runTests();
