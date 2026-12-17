# Spec 010: Open Assembly as part of the page

**Status**: Implemented 2026-12-16, not yet deployed · **Owner request**: 2026-12-16

## Why
The assembly was a second website in a frame, with its own header, scrollbar and style.

## Requirements
- **FR-1001** The assembly is one page with one scrollbar, for every session.
- **FR-1002** Anyone can write a thought or record a voice note (up to 3 minutes) without an account, after agreeing that it joins the public record.
- **FR-1003** Backing a voice, from its card or from the room poll, is one shared count per device, shown on the room screen.
- **FR-1004** Replies are written in place. Removed content shows the committee notice and takes no replies or backing.
- **FR-1005** New voices appear within 10 seconds without disturbing playback, typing or focus.
- **FR-1006** A failed send keeps everything the neighbor wrote or recorded.
- **FR-1007** The projected QR code (`/join`) and "Share in the Assembly" on a field note open the composer.

## Not included
Neighbors' photos: see handoff.md, 2026-12-16.

## Tests
`frontend/tests/security/assembly.spec.ts`, `frontend/tests/security/field-notes.spec.ts`.
