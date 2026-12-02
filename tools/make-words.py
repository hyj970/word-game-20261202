# Builds game/src/words.js from the system hunspell dictionary (word data, not
# code) plus a hand-written list of common words. Run: python3 tools/make-words.py
import re
import random

words = set()

# Hand-written common words first: these are the words a player will try most.
seed_words = set()
with open('tools/common-seed.txt', encoding='utf-8') as f:
    for line in f:
        for w in line.strip().lower().split():
            if re.fullmatch(r"[a-z]{3,8}", w):
                seed_words.add(w)
words.update(seed_words)
seed_count = len(seed_words)

# System dictionary: every 3- and 4-letter word, plus an even alphabetical
# sample of the longer words so the list covers the whole alphabet.
by_len = {n: [] for n in (5, 6, 7, 8)}
with open('/usr/share/hunspell/en_US.dic', encoding='utf-8', errors='ignore') as f:
    next(f)  # word count line
    for line in f:
        w = line.strip().split('/')[0].lower()
        if re.fullmatch(r"[a-z]{3,4}", w):
            words.add(w)
        elif re.fullmatch(r"[a-z]{5,8}", w):
            by_len[len(w)].append(w)

caps = {5: 1200, 6: 700, 7: 350, 8: 200}
rng = random.Random(20261202)
for n, cap in caps.items():
    pool = sorted(set(by_len[n]) - words)
    if len(pool) > cap:
        step = len(pool) / cap
        pool = [pool[int(i * step)] for i in range(cap)]
    words.update(pool)

ordered = sorted(words)
seed_ordered = sorted(seed_words)
text = ' '.join(ordered)
header = (
    "// Word Cascade's dictionary: common English words, 3 to 8 letters, one\n"
    "// space-separated string (a Set is built from it at boot). Sourced from the\n"
    "// system's hunspell dictionary plus a hand-written common-words list.\n"
    "// COMMON_WORDS is the hand-written list alone: the autopilot and the word\n"
    "// matcher prefer these everyday words over dictionary rarities.\n"
    f"export const WORDS = \"{text}\";\n"
    f"export const COMMON_WORDS = \"{' '.join(seed_ordered)}\";\n"
    "export const WORD_SET = new Set(WORDS.split(' '));\n"
    f"export const WORD_COUNT = {len(ordered)};\n"
)
with open('game/src/words.js', 'w', encoding='utf-8') as f:
    f.write(header)
print(f"seed={seed_count} total={len(ordered)} bytes={len(header)}")
print("sample:", ' '.join(ordered[:20]))
