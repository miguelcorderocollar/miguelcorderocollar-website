---
title: "Everything I make is code now"
description: Videos, 3D models, slides, even a stamp for my aunt. Code is easy to change, to check and to reuse, and every project makes the next one better.
published: 2026-12-27
tags:
  - ai
  - tooling
draft: true
slug: everything-i-make-is-code-now
---

My aunt makes ceramics, and this week I designed a stamp so she can sign them. An AI agent traced her signature from a photo and turned it into a model for a 3D printer. I never opened a design program. The whole stamp is a text file, and these are two of its settings:

```
// width of the signature, in mm
ancho_final = 35;

// how much the clay shrinks, in %
merma = 10;
```

If her clay shrinks a bit more, I change the 10 to a 12 and I have a new stamp.

Almost everything I make works like this now. My videos are web pages, filmed frame by frame. My 3D models are built by scripts. At work, images, presentations and training material go the same way. The agents do the typing, and I do the asking and the complaining.

Code is what agents handle best, and that would be reason enough. But it also fixes things that have always annoyed me about creative tools.

## Nothing is hidden

Email templates taught me this long before AI. The ones made in a visual editor broke when you moved the wrong box, and nobody could tell you why. The ones written in HTML broke too, but you could look inside and find the problem.

I loved Premiere, but only Premiere knows what's going on in a Premiere project. [My last video](/blog/why-i-built-my-own-design-system/) is 300 lines of code, plus the parts it borrows from my design system. They take up 26 kilobytes, for a film of 70 megabytes, and all you need to open them is a browser. If a scene feels short, I say so, and the agent finds the line. Git, which keeps the history of every file, shows me exactly what changed, so I can try a bad idea and go back.

## Say it once

This Christmas I made a film where my family sets off fireworks from the roof. One list holds every rocket: who launches it, when it goes up and when it explodes. The picture reads that list, and so does the sound. Move a rocket by half a second and its bang moves with it.

In an editing program those are two things to fix, and I'd forget one of them.

## Check it against the real world

The house in that film exists. Agents built it from public data: the land registry gives the outline and the number of floors, aerial surveys give the heights, and a few photos from the street give the windows and doors.

A script then puts a virtual camera where the photographer stood and draws the edges of the model over the photo. If a window is in the wrong place, you see it, fix a number and look again. With a model shaped by hand, I'd be guessing.

## Every project leaves something behind

I made that house on Christmas Eve. Before midnight, what the agents had learned was already a skill: a folder of instructions and scripts that any agent can pick up. It says where to find the data, how to measure a wall from a photo and which mistakes to avoid. Two days later another project needed a whole town centre, so now the skill can do that too.

I have 16 of these. One knows how to plan a film, another finds music I'm allowed to use, another checks that the colours and the sound come out right. No project starts from zero any more.

Small lessons count as much as big ones. A misspelled name once ruined a whole render of the film, and now a script catches that mistake in a second. If I give the same correction twice, it becomes a rule. And when I saw agents comparing a 3D character with its drawing by staring at pictures, over and over, they got a tool that measures both and says what's wrong in ten lines.

One of the 16 is about this very habit. It asks agents to finish the job and then make the next one easier: look for a good tool that already exists, and if there isn't one, propose building it. And to think big, because a repeated step can become a script, a script can become a tool, and now and then a tool should become an app.

Not long ago, building something to save myself an hour made no sense. Now it can be ready before the hour is over. I think this is where most of the value will be: in everything a project leaves behind, more than in the project itself.

A finished video doesn't give you much to build on. The code that made it does.

## The part that isn't code

A script can tell me that a window is ten centimetres off. It can't tell me that a scene is boring.

At one point the film had five shots of people raising their arms. Nothing was broken, but it was the same shot five times. And for the voices, the ones that sounded like a phone video were better than the ones that sounded like actors. No test would have caught either of those.

You need taste to notice, and enough knowledge to say what you want instead. I can turn some of that into rules, but first somebody has to see it. The easier it gets to make things, the more I think that matters. Mine comes from years of making things for fun, which turned out to be [the best preparation I could have had](/blog/preparing-for-ai-my-whole-life/).

My aunt's stamp hasn't touched clay yet. If it comes out wrong, I know which number to change. And the next stamp will start from there.
