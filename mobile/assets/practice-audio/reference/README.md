# Study-tool reference audio

These are synthesized English reference recordings, not user recordings or
automatic pronunciation assessments. Source: Windows System.Speech,
Microsoft Zira Desktop, en-US. They ship locally with the Android bundle.

Rebuild on Windows using `scripts/generate-reference-audio.ps1`, then run
`node scripts/reference-audio-metadata.mjs`. The generated normal/paused PCM16
WAV files and clarity variants are checked in. Paused variants insert real
800ms SSML breaks between sentences. Focus variants apply an actual 120Hz
high-pass and consonant presence boost, with peak limiting. Changing clarity
restarts the reference; speed retains pitch correction.

`metadata.json` records the actual PCM duration, SHA-256 and RMS waveform bins
for every variant. Tests recompute those values from every file. Runtime
timestamps, progress and seek use expo-audio native status; they are not timer
estimates from text. An unknown transcript or bundle/language version fails
visibly rather than playing an unrelated sample.

Existing practice results stay stored. Tool content version 2 advertises this
reference bundle; version 1 snapshots need refresh before submitting new work.
