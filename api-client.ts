type Vote = {
  comment: number;
  voter: string;
};

type Credentials = {
  login: string;
  password: string;
  deck: string;
};

class RESTClient {
  base = "localhost:3000";
  cors = false;

  constructor(base: string) {
    this.base = base;
    this.cors = false;
  }

  async getVersion() {
    return fetch(this.base + "/version", {
      method: "GET",
      mode: this.cors ? "cors" : "same-origin",
      cache: "no-store",
    }).then((response) => response.json());
  }

  async getToken(deck: string | undefined = undefined) {
    const url = deck
      ? `${this.base}/token?deckid=${deck}`
      : `${this.base}/token`;
    return fetch(url, {
      method: "GET",
      mode: this.cors ? "cors" : "same-origin",
      credentials: this.cors ? "omit" : "include",
      cache: "no-store",
    }).then((response) => response.json());
  }

  async getLogin(credentials: Credentials) {
    const response = await fetch(this.base + "/login", {
      method: "PUT",
      mode: this.cors ? "cors" : "same-origin",
      cache: "no-store",
      body: JSON.stringify(credentials),
    });
    // For some reason the backend always returns a 200, even if the login failed.
    if (response.ok) {
      try {
        return await response.json();
      } catch (error) {
        console.error(
          "Parsing of login data failed. Credentials are probably invalid."
        );
        throw "Login failed.";
      }
    } else {
      throw "Login failed.";
    }
  }

  async getComments(deck: string, slide: string, token: string | undefined) {
    let data = { deck, slide, token };
    return fetch(this.base + "/comments", {
      /* Need to use put, because server does not accept data in
             request body of GET. */
      method: "PUT",
      mode: this.cors ? "cors" : "same-origin",
      cache: "no-store",
      body: JSON.stringify(data),
    }).then((response) => response.json());
  }

  async submitComment(
    deck: string | undefined,
    slide: string | undefined,
    token: string | undefined,
    markdown: string | undefined,
    id: number | undefined,
    location: string | undefined
  ) {
    let data = { deck, slide, token, markdown, id, location };
    const response = await fetch(this.base + "/comments", {
      method: "POST",
      mode: this.cors ? "cors" : "same-origin",
      body: JSON.stringify(data),
    });
    if (response.ok) return await response.json();
    else {
      return -1;
    }
  }

  async deleteComment(key: number, token: string) {
    let data = { key, token };
    return fetch(this.base + "/comments", {
      method: "DELETE",
      mode: this.cors ? "cors" : "same-origin",
      body: JSON.stringify(data),
    });
  }

  async voteComment(vote: Vote) {
    return fetch(this.base + "/vote", {
      method: "PUT",
      mode: this.cors ? "cors" : "same-origin",
      cache: "no-store",
      body: JSON.stringify(vote),
    });
  }

  async postAnswer(
    comment: number,
    token: string,
    markdown: string,
    link: string | undefined
  ) {
    let data = { comment, markdown, link, token };
    return fetch(this.base + "/answers", {
      method: "POST",
      mode: this.cors ? "cors" : "same-origin",
      body: JSON.stringify(data),
    });
  }

  async deleteAnswer(key: number, token: string) {
    let data = { key, token };
    return fetch(this.base + "/answers", {
      method: "DELETE",
      mode: this.cors ? "cors" : "same-origin",
      body: JSON.stringify(data),
    });
  }
}

export default RESTClient;
