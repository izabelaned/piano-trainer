# piano-trainer
## Deploying

Before each commit run `python3 tools/bump-version.py`. It stamps a version into
`index.html` (CSS link + an import map for every module), so browsers load the new
files right away instead of a cached copy.

## Private lesson

Lesson 10 is stored encrypted in `data/private-lesson.enc.json` and opens only with a password
(AES-GCM, key from PBKDF2 — in the browser, nothing is sent anywhere). Its plain source lives in
`private/lesson.json`, which is git-ignored. To create or change it (and to change the password):

    node tools/encrypt-private.mjs private/lesson.json

then commit `data/private-lesson.enc.json`. Without that file the lesson doesn't appear at all.
