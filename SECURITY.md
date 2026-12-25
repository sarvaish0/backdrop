# Security policy

## Supported versions

Fixes go into the latest release.

## Reporting a vulnerability

Please do not open a public issue. Use [private vulnerability reporting](https://github.com/sarvaish0/backdrop/security/advisories/new), which only the maintainer can see.

Say which version you used, what happens, and how to reproduce it. A small wallpaper that shows the problem helps most.

This is a one-person project, so there is no promised response time.

## What counts

Web wallpapers are untrusted pages that run in a sandbox. These are examples of vulnerabilities:

- A wallpaper reading files outside its own folder.
- A wallpaper running a program, opening a window, leaving its page or downloading a file.
- A wallpaper using the camera, microphone or notifications.
- A wallpaper receiving pointer input while the pointer is over another app.

A wallpaper using the internet is expected behaviour. So is the SmartScreen warning on the unsigned installer.
