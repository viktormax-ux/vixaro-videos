# Vixaro videos — standing preferences

- **Language: every clip is in Bulgarian.** Voiceover, subtitles and any on-screen copy are Bulgarian. Reply to the user in Bulgarian.
- Voiceovers are made in ElevenLabs (voice "Milena") and handed over as MP3. Cut the picture to the voiceover's phrases; music and SFX duck under the voice.
- Format for Reels/TikTok/Shorts: vertical 9:16, 1080×1920, 30 fps, AAC 48 kHz, loudness −14 LUFS, true peak ≤ −1 dBTP.
- Burned-in Bulgarian subtitles need the exact script text (ask for it); `promo-message-templates/subtitles.py` times them to the voiceover.
- Each clip lives in its own folder with its source (`timeline.cjs` drives picture and sound; `build.sh` rebuilds).
