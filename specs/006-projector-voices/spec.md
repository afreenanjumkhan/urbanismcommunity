# 006 · Projector with QR code and voices from the room

Owner and peer review, December 5, 2026. The projected board no longer shows the session map.

- `/project` fills the screen: tonight's question, the live session map, and an "Add your voice" QR code in the corner. Posters stay on the Live board only.
- Map pins for the three notes on screen are enlarged; the others are faded. New pins drop in.
- The QR code opens `aiabrooklynurbanism.com/join`. That address goes to Assembly 001 and highlights Add your voice.
- Along the bottom, three comments and field notes from the Midwood session share the screen. Every eight seconds the row slides along by one; a red line shows the time to the next move. New notes join at the front within five seconds, marked Just added.
- A Present on a screen button on the Live board opens the projector full screen. Controls hide after a few seconds without mouse movement.
- The map scales to fit and is never cropped.
- Pause stops the posters and the strip. Reduced motion shows the notes without movement. An empty session invites the first voice.
- `?sample` on 127.0.0.1 or localhost shows labelled sample notes for previews. They are never saved or sent.
- Each card keeps the name, time and topic on its bottom line, level across the row. The join address beside the QR code stays on one line.
- The Live board (`/board`, Live board in the menu) is now this presentation view. `/project` redirects to it. Exit goes to the Assembly 001 folder and Home goes to the home page. On phones the controls stay visible and one voice shows at a time. The earlier board template (posters and filterable map) is kept in `prototype/index.html` but no route shows it.

## Room poll (December 5, 2026)

- Every voice added to the Midwood session is a poll choice. Tapping Appreciate on a voice (assembly page, any phone) backs it; one backing per device per voice, using the existing reactions table.
- The API now returns `likes` on each entry, counted by the server from `reactions`. A client cannot set it.
- On the board the right side alternates between the live map and the poll every twenty seconds, with a Live map / Room poll switch. Pause holds the current one.
- The poll shows the five most backed voices as bars in their topic colour. Rows slide to their new place when the order changes and the count pulses when a voice gains backing. Comment cards show their ♥ count.
- `?sample` previews add a backing every few seconds so the movement can be reviewed.
- The Midwood session poll (Open the session poll on the assembly page) is now the same room poll: every voice with a Back button, ranked by backing, full sentences. The fixed three-option poll stays for other sessions. Back and Appreciate are the same backing.
- Poll rows show whole sentences. On the board, if five rows do not fit, fewer are shown instead of cutting text.
- Session page design: each voice is a ballot card in the conversation-card style (square, ruled, white on the cream panel) with rank, full sentence, name and topic, a heart count, and a topic-coloured meter along the bottom. Tapping the card backs it; the leading voice is marked; order holds steady while someone is voting; five show first with Show all below; Live on the room screen marker.

## Voice recordings in the record (December 5, 2026)

- Voice-note recordings are uploaded to the API (`POST /api/v1/recordings`, raw audio body, up to 8 MB, audio types only, 12 per device per day) and stored in Postgres (`recordings` table, migration 0005). `GET /api/v1/recordings/{id}` plays them back with range support.
- Entries carry `mediaId` (voice notes only, unknown ids dropped) and `duration` in seconds. Before this, the server rejected every voice note because of the unknown `duration` field, so none reached the shared record.
- Recording no longer depends on device-storage consent. The required agreement now reads "I agree to include this note and my recording in the assembly’s public record." Anyone viewing the session can play the recording; the board marks such cards Recorded and never plays audio.
- The typed summary stays required; it is what the board, map and poll show. Transcription is not part of this change.
