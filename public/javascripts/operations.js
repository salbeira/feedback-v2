async function dialogConfirmation(message) {
  const promise = new Promise((resolve, reject) => {
    const dialog = document.createElement("dialog");
    dialog.addEventListener("close", () => {
      dialog.remove();
      const returnValue = dialog.returnValue;
      resolve(returnValue === "yes");
    });
    const span = document.createElement("span");
    span.innerText = message;
    dialog.appendChild(span);
    const buttons = document.createElement("div");
    const confirm = document.createElement("button");
    confirm.value = "yes";
    confirm.innerText = "Löschen";
    confirm.addEventListener("click", () => {
      dialog.close("yes");
    });
    const cancel = document.createElement("button");
    cancel.value = "no";
    cancel.innerText = "Abbrechen";
    cancel.addEventListener("click", () => {
      dialog.close("no");
    });
    buttons.appendChild(confirm);
    buttons.appendChild(cancel);
    dialog.appendChild(buttons);
    document.body.appendChild(dialog);
    dialog.showModal();
  });
  return promise;
}

async function dialogTextArea(message, text, label = "Bearbeiten") {
  const promise = new Promise((resolve, reject) => {
    const dialog = document.createElement("dialog");
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue);
    });
    const span = document.createElement("span");
    span.innerText = message;
    dialog.appendChild(span);
    const area = document.createElement("textarea");
    area.value = text;
    dialog.appendChild(area);
    const buttons = document.createElement("div");
    const confirm = document.createElement("button");
    confirm.innerText = label;
    confirm.addEventListener("click", () => {
      dialog.close(area.value);
    });
    const cancel = document.createElement("button");
    cancel.innerText = "Abbrechen";
    cancel.addEventListener("click", () => {
      dialog.close(undefined);
    });
    buttons.appendChild(confirm);
    buttons.appendChild(cancel);
    dialog.appendChild(buttons);
    document.body.appendChild(dialog);
    dialog.showModal();
  });
  return promise;
}

async function deleteComment(id) {
  const confirm = await dialogConfirmation(
    "Möchten Sie diese Frage wirklich löschen?"
  );
  if (confirm) {
    const response = await fetch(`/api/v2/comments/${id}`, {
      method: "DELETE",
    });
    if (response.ok) {
      window.location.reload();
    } else {
      console.error("[ERROR] ", response.status);
    }
  }
}

async function editComment(event, id) {
  const target = event.target;
  const comment = target.closest(".comment");
  const text = comment.querySelector(".commentText");
  const edit = await dialogTextArea("Kommentar bearbeiten", text.innerText);
  if (edit) {
    const response = await fetch(`/api/v2/comments/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ comment: edit }),
    });
    if (response.ok) {
      window.location.reload();
    } else {
      console.error("[ERROR] ", response.status);
    }
  } else {
    console.error("[ERROR]");
  }
}

async function answerComment(event, id) {
  const answer = await dialogTextArea("Antworten", "", "Absenden");
  if (answer) {
    const response = await fetch(`/api/v2/answers`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ comment: id, markdown: answer }),
    });
    if (response.ok) {
      window.location.reload();
    } else {
      console.error("[ERROR] ", response.status);
    }
  } else {
    console.error("[ERROR]");
  }
}

async function deleteAnswer(id) {
  const confirm = await dialogConfirmation(
    "Möchten Sie diese Antwort wirklich löschen?"
  );
  if (confirm) {
    const response = await fetch(`/api/v2/answers/${id}`, {
      method: "DELETE",
    });
    if (response.ok) {
      window.location.reload();
    } else {
      console.error("[ERROR] ", response.status);
    }
  }
}
