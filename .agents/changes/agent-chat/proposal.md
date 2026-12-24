# Talk to the agent in a chat, not in a terminal

Queued: 2026-12-24

## The ask

> cosas a mejorar la barra lateral donde esta lo agente deberia ser separada por workscape , agents etc... no solo se puede abrir proyecto creando tarea si no que se puede abrir por carpeta loca, github , gitlab lo que sea y puede havlar desde alli y crear tareas de alli […]. aparte de esto no em gusta que todo sea en la terminal si son que la ocnversacion sea en un chat […]

## The reading

The work's centre is a conversation: the person's messages, the agent's answers as formatted text, each tool call as one line that
opens, and the questions, permissions and composer Atril already has. The terminal stays one press away.

Built over the running Claude Code, reading the transcript its hook already names (`~/.atril/transcripts`). Not the Agent SDK for now: it would replace tmux, the hooks and every state Atril reads today.
Ceiling: the text arrives by whole messages, not letter by letter.

> que la secciones de chat sea capaz de mostra imagenes , videos, chrmoium etc..

- An image, a video or a local page the agent made shows inside the conversation, and opens large.
- The page is a real browser view of the work's own server, usable there; pointing at something in it adds it to the message with a picture.
- Images and files can be attached to a message.
- Only files of the work's folder and pages of this Mac load by themselves; any other address is a link that opens in the person's browser (assumed).

## Notes, 24 December: images and QA in the conversation

Asked: «boceto de como e ven imagenes» and «ver los test de qa en el chat». Drawn in the local concept.

- A pasted image shows inside the person's message. Two shots of one screen show as before and after with a slider;
  several show as a strip. Opening one gives next, previous and a point to comment, which goes to the message box.
- The QA run is a card in the conversation: how many criteria pass, and per criterion its state, steps, time and
  screenshots. A failure opens by itself and says what went wrong; an untested one says why. Its actions are «Have it
  fixed», «Test again» and the video. The data is already in `QaReport` (`criteria`, `entries` with `steps` and `shot`).
