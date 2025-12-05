type Token = string | null;

type FeedbackUser = {
  id: number;
  username: string;
  password: string;
  email: string;
};

type FeedbackComment = {
  id: number;
  author: Token;
  deck: string;
  slide: string;
  markdown: string;
  html: string;
  created: Date;
  location: string;
};
