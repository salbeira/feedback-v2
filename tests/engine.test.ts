import { describe, expect, test } from "@jest/globals";
import V1Client from "../api-client";

const url = "http://localhost:8081";

describe("decker engine", () => {
  const client = new V1Client(url);
  test("get token: get a response containing a random token", async () => {
    const response = await client.getToken("test-deck");
    expect(response).toHaveProperty("random");
  });
  test("get token without query parameter", async () => {
    const response = await client.getToken();
    expect(response).toHaveProperty("random");
  });
  test("post comment: post a new comment and expect the new comment's id as a response", async () => {
    const tokenResponse = await client.getToken("test-deck");
    expect(tokenResponse).toHaveProperty("random", expect.any(String));
    const token = tokenResponse.random;
    const commentResponse = await client.submitComment(
      "test-deck",
      "test-slide",
      token,
      "Test Comment",
      undefined,
      undefined
    );
    expect(typeof commentResponse).toBe("number");
  });
  test("get comments: retrieve a list of comments with certain attributes", async () => {
    const tokenResponse = await client.getToken("test-deck");
    expect(tokenResponse).toHaveProperty("random");
    const token = tokenResponse.random;
    const commentResponse = await client.getComments(
      "test-deck",
      "test-slide",
      token
    );
    expect(commentResponse).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: expect.any(Number),
          author: expect.any(String),
          markdown: expect.any(String),
          html: expect.any(String),
          created: expect.any(String),
          slide: expect.any(String),
          votes: expect.any(Number),
          didvote: expect.any(Boolean),
          answers: expect.any(Array),
        }),
      ])
    );
  });
  test("delete comments: amount of comments before and after a create and delete is equal", async () => {
    const tokenResponse = await client.getToken("test-deck");
    expect(tokenResponse).toHaveProperty("random");
    const token = tokenResponse.random;
    const firstResponse = await client.getComments(
      "test-deck",
      "test-slide",
      token
    );
    const postResponse = await client.submitComment(
      "test-deck",
      "test-slide",
      token,
      "Test Comment",
      undefined,
      undefined
    );
    const deleteResponse = await client.deleteComment(postResponse, token);
    expect(deleteResponse).toHaveProperty("status", 204);
    const secondResponse = await client.getComments(
      "test-deck",
      "test-slide",
      token
    );
    expect(firstResponse.sort()).toEqual(secondResponse.sort());
  });
  test("login: receive a token containing an admin key", async () => {
    const credentials = {
      login: "test",
      password: "test",
      deck: "test-deck",
    };
    const tokenResponse = await client.getLogin(credentials);
    expect(tokenResponse).toHaveProperty("admin", expect.any(String));
  });
  test("post answer: login and post an answer to a question", async () => {
    const credentials = {
      login: "test",
      password: "test",
      deck: "test-answer-deck",
    };
    const tokenResponse = await client.getToken("test-answer-deck");
    const adminResponse = await client.getLogin(credentials);
    const userToken = tokenResponse.random;
    const adminToken = adminResponse.admin;
    const commentResponse = await client.submitComment(
      "test-answer-deck",
      "test-slide",
      userToken,
      "Test Comment",
      undefined,
      undefined
    );
    const answerResponse = await client.postAnswer(
      commentResponse,
      adminToken,
      "Test Answer",
      undefined
    );
    const deckResponse = await client.getComments(
      "test-answer-deck",
      "test-slide",
      userToken
    );
    const comment = deckResponse.find(
      (comment: any) => comment.id === commentResponse
    );
    expect(comment.answers.length).toBeGreaterThan(0);
    expect(comment.answers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: expect.any(Number),
          markdown: expect.any(String),
          html: expect.any(String),
          //          link: expect.any(String), // is actually never used
          created: expect.any(String),
        }),
      ])
    );
  });
  test("delete answer: login, post an answer, then delete an answer", async () => {
    const credentials = {
      login: "test",
      password: "test",
      deck: "test-answer-deck",
    };
    const tokenResponse = await client.getToken("test-answer-deck");
    const adminResponse = await client.getLogin(credentials);
    const userToken = tokenResponse.random;
    const adminToken = adminResponse.admin;
    const commentResponse = await client.submitComment(
      "test-answer-deck",
      "test-slide",
      userToken,
      "Test Comment",
      undefined,
      undefined
    );
    const answerResponse = await client.postAnswer(
      commentResponse,
      adminToken,
      "Test Answer",
      undefined
    );
    const deckResponse = await client.getComments(
      "test-answer-deck",
      "test-slide",
      userToken
    );
    const comment = deckResponse.find(
      (comment: any) => comment.id === commentResponse
    );
    const answer = comment.answers[0];
    await client.deleteAnswer(answer.id, adminToken);
    const cleanResponse = await client.getComments(
      "test-answer-deck",
      "test-slide",
      userToken
    );
    const cleanComment = cleanResponse.find(
      (comment: any) => comment.id === commentResponse
    );
    expect(cleanComment.answers.length).toBe(0);
  });
  test("vote for comment: add and then retract a vote", async () => {
    const token1 = (await client.getToken("test-deck")).random;
    const token2 = (await client.getToken("test-deck")).random;
    const commentResponse = await client.submitComment(
      "test-answer-deck",
      "test-slide",
      token1,
      "Test Comment",
      undefined,
      undefined
    );
    const vote = { comment: commentResponse, voter: token2 };
    const voteResponse = await client.voteComment(vote);
    const deckResponse = await client.getComments(
      "test-answer-deck",
      "test-slide",
      token1
    );
    const comment = deckResponse.find(
      (comment: any) => comment.id === commentResponse
    );
    expect(comment.votes).toBe(1);
    const retractResponse = await client.voteComment(vote);
    const cleanResponse = await client.getComments(
      "test-answer-deck",
      "test-slide",
      token1
    );
    const cleanComment = cleanResponse.find(
      (comment: any) => comment.id === commentResponse
    );
    expect(cleanComment.votes).toBe(0);
  });
});

describe("invalid requests", () => {
  const client = new V1Client(url);
  test("post comment: missing slide: should fail", async () => {
    const tokenResponse = await client.getToken("test-deck");
    expect(tokenResponse).toHaveProperty("random", expect.any(String));
    const token = tokenResponse.random;
    const commentResponse = await client.submitComment(
      "test-fail-deck",
      undefined,
      token,
      "Test Comment",
      undefined,
      undefined
    );
    expect(commentResponse).toBe(-1);
  });
  test("post comment: missing deck: should fail", async () => {
    const tokenResponse = await client.getToken("test-deck");
    expect(tokenResponse).toHaveProperty("random", expect.any(String));
    const token = tokenResponse.random;
    const commentResponse = await client.submitComment(
      undefined,
      "test-slide",
      token,
      "Test Comment",
      undefined,
      undefined
    );
    expect(commentResponse).toBe(-1);
  });
  test("post comment: missing token: succeeds, created comment has a null author", async () => {
    const commentResponse = await client.submitComment(
      "test-fail-deck",
      "test-fail-slide",
      undefined,
      "Test Comment",
      undefined,
      undefined
    );
    const comments = await client.getComments(
      "test-fail-deck",
      "test-fail-slide",
      undefined
    );
    expect(commentResponse).toBeGreaterThan(-1);
    expect(comments).toEqual(
      expect.arrayContaining([expect.objectContaining({ author: null })])
    );
  });
});
