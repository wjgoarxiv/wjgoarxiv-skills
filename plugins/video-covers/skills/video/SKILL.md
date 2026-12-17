---
name: video
description: The front door for video requests in video-covers. Reads what the film is for - a README, a film safe for anyone, a live or web effect, a mood or music reel with real scenes, or words as the film - picks the one skill that makes it (readme-studio, lit-typographic-motion, agentvfx or lit-strobe-reel and its five looks), or video-review when a video that already exists needs checking, says which in one line and loads it. Use when someone asks for a video, film, clip, reel, loop, visualizer or README cover without naming a skill, asks to review, check or QA a video file, or asks which video skill to use. A request that already names a skill goes straight to that skill.
---

# video

This skill makes nothing itself. It picks the skill, loads it with the Skill tool, and hands it the request word for
word. The chosen skill then runs its own steps, checks and questions.

## Pick the skill

Read what the film is for, then go down the table and take the first row that fits.

| Use | The request asks for | Load |
| --- | --- | --- |
| Review a video that exists | Review, check or QA a video file the user already has: a film made here, one from elsewhere, or a reference clip to study; it reads the file and changes nothing | `video-covers:video-review` |
| A README | A README to write or rewrite, with or without its animated cover | `video-covers:readme-studio` |
| Safe for anyone | A cover loop on its own for a README or a hero, or a film with a flash limit: accessible, an ad, broadcast, a public screen | `video-covers:lit-typographic-motion` |
| Live, in a page or on a stage | A music-reactive shader clip, a visualizer, a festival or stage loop, a live effect for a web page | `video-covers:agentvfx` |
| Mood or music reel with real scenes | A reel of photographed objects and places cut to a beat: a strobe reel, a night or club visual, a calm music reel, a scanned-blueprint or wireframe look, a photoreal scene whose own light makes the flashing | `video-covers:lit-strobe-reel` |
| Words as the film | Kinetic type, a lyric or quote video, a title sequence, a product or story film, any other short film | `video-covers:lit-typographic-motion` |

lit-strobe-reel chooses one of five looks for the whole film: `poster` (Swiss type, full strobe), `dawn` (low sun,
slow camera, no strobe), `nightglass` (a sodium-lit night, cold green and one amber light, strobe in bursts), `blueprint` (cyanotype grain,
long holds) and `acidscan` (acid green and ultramarine, wireframe, scan lines). A request that names one of these moods goes
to it.

These belong elsewhere; say so in one line and load nothing here:

| The request asks for | Where it goes |
| --- | --- |
| Editing, trimming or captioning footage the user already has | No skill in this plugin |
| Slides or a report with no video noun | `decks:lit-pptx` or `documents:lit-docx` |
| A web page, a video inside a page, UI motion | `design:frontend-ui-ux` |

## How the five differ

| | lit-typographic-motion | lit-strobe-reel | agentvfx | readme-studio | video-review |
| --- | --- | --- | --- | --- | --- |
| Makes | A finished short film or a silent cover loop | A 16:9 reel with sound in one of five looks | A 3-5 s shader clip, a loop or a web effect | A README and its cover | A review folder of findings, frame sheets and listening pages for a video that exists |
| Flash check | A flash audit that withholds a failing film | None | A flash audit; it enforces the limit only in `broadcast-safe` mode | A loop seam and reduced-motion check | Reports the flash audit as information on any file |
| Harness | Every harness | Claude Code only | Claude Code only | Every harness | Claude Code only |

## When two rows fit

- A flash limit wins: take lit-typographic-motion, or agentvfx with `broadcast-safe` mode, never lit-strobe-reel, even
  with its strobe off.
- A user who is present gets one question naming the two skills and what each would make. Under a bare `lit`, or in a
  non-interactive run, take the higher row and say so in one line.

## Hand-off

1. Say in one line which skill was picked and why, in the user's language.
2. For lit-strobe-reel, put this first unless the request asks for a calm film with no strobe: **Strobe warning.** The
   film inverts the whole frame up to 30 times a second and no flash check runs.
3. When the user gave frames or stills they want the film to feel like, pass their paths along: lit-strobe-reel takes
   one to four in its `refs` slot, and lit-typographic-motion compares its contact sheet against them.
4. Load the skill with the Skill tool and pass the request unchanged. Follow that skill from then on; this file has
   no further steps.
