---
title: "Everything I make is code now"
description: Videos, 3D models, slides, even a stamp for my aunt. Why I moved my creative work to code, and what it still can't do for me.
published: 2026-12-27
tags:
  - ai
  - tooling
draft: true
slug: everything-i-make-is-code-now
---

My aunt makes ceramics, and this week I designed a stamp so she can sign them. An AI agent traced her signature from a photo and wrote the model for a 3D printer. I never opened a design program. The whole stamp is a text file, and these are two of its lines:

```
ancho_final = 35;   // width of the signature on the finished piece, in mm
merma = 10;         // how much the clay shrinks when it's fired, in %
```

If her clay shrinks a bit more, I change the 10 to a 12 and I have a new stamp.

Almost everything I make works like this now. My videos are web pages that a program films frame by frame. My 3D models are built by scripts, and at work I make images, presentations and training material in a similar way. I don't write most of that code myself. I say what I want, an agent writes it, and I look at the result.

It started as a way to let AI help me. I've stayed because code turned out to be a better material.

## You can see what's inside

Email templates taught me this long before AI. The ones made in a visual editor broke when you moved the wrong box, and nobody could tell you why. In the ones written in HTML, the language of web pages, you could look for the problem and find it.

Video projects have the same trouble. I loved Premiere, but only Premiere knows what's going on in a Premiere project. [My last video](/blog/why-i-built-my-own-design-system/) is about 300 lines of code, plus the parts it borrows from my design system. If I want a scene to last longer, I say so, and an agent finds the right line. I can see exactly what it changed, and if it was a bad idea, I go back to the version before.

It's also light. The finished film is 70 megabytes, and those 300 lines are 26 kilobytes. And the tools are open: a browser draws the videos and Blender makes the 3D, so anyone can open my projects without buying a licence first.

## Say it once

This Christmas I made a film where my family sets off fireworks from the roof. There's a single list with every rocket: who launches it, when it goes up and when it explodes. The picture reads that list, and so does the sound. Move a rocket by half a second and its bang moves too.

In an editing program those would be two things to fix, and I'd forget one of them.

## You can check it against the real world

The house in that film exists. Agents built it from public data: the land registry gives the outline and the number of floors, and aerial surveys give the heights. A few photos from the street give the windows and doors.

All of that is measurements, so the model can be checked against a photo. A script puts a virtual camera where the photographer stood and draws the edges of the model on top of the picture. If a window is in the wrong place, you see it. Then you fix a number and look again.

## Everything is an example for the next thing

First I had a realistic version of that house, to walk around it on my phone. When I wanted a toy version for the film, the agent started from the same measurements. Nobody had to build the house twice.

The same happens with smaller things. When I ask for a new image, the agent can open the earlier ones and read how they were made: the sizes, the colours, the mistakes we already fixed.

It only works if you can find things. So every project has its own folder, with a page that says what's inside, what was decided and what we learned. The agents read that page before they touch anything, and it helps me too when I come back after a while.

## What code can't tell you

Code makes a mistake easier to find. It doesn't tell you if the result is any good.

There's a [recent study](https://arxiv.org/abs/2609.35143) that gave agents 56 real video-editing jobs. They did better writing code than clicking around in an editing program, but even the best one completed only 15. When freelance editors compared the agents' videos with a human edit, they chose the human one 83.5% of the time. The agents looked for errors in their videos and missed that a cut felt wrong.

That matches what I see. I still watch every version and say what's off, and it's most of my work. And if I came back from a trip with hours of footage, I'd open a normal editor and cut it by feel.

But when I can say what I want, I'd rather have it in code. My aunt's stamp hasn't touched clay yet. If it comes out wrong, I know which number to change.
