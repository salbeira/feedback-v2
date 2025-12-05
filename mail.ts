import config from "./config.json";
import child_process from "child_process";

export function new_comment_mail(
  recepient: string,
  deck: string,
  slide: string,
  text: string,
  referrer: string
) {
  if (
    config.mail_config &&
    config.mail_config.mail_program &&
    config.mail_config.mail_program !== ""
  ) {
    try {
      const process = child_process.spawn(
        `${config.mail_config.mail_program}`,
        ["-t"]
      );
      process.stdin.write("From: " + config.mail_config.mail_from + "\n");
      process.stdin.write("MIME-Version: 1.0\n");
      process.stdin.write("Content-Type: text/html\n");
      process.stdin.write("To: " + recepient + "\n");
      process.stdin.write(
        "Subject: Decker: Neue Frage im deck: " + deck + "\n\n"
      );
      process.stdin.write(
        `<!DOCTYPE HTML>
<html>
<head><title>Neue Frage im deck: ${deck}</title>
<body>
<h1>Neue Frage im deck: ${deck}</h1>
<h2>Folie: <a href=${referrer}>${slide}</a></h2>
<div>${text}</div>
</body>
</html>`
      );
      process.stdin.end();
    } catch (error) {
      console.error(error);
      return;
    }
  } else {
    console.error("Kein Mailprogramm konfiguriert.");
    return;
  }
}
