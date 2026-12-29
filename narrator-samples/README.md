# Narrator voice samples (issue #110)

Output of the voice spike, 2026-12-29, Colab T4. Test sentences only, nothing here is used by the game. Encoded to AAC 128 kb/s mono from the original WAV files.

| Folder / prefix | What it is |
|---|---|
| `qwen/voicedesign_en_*` | Qwen3-TTS VoiceDesign, a voice invented from a text description, English only. `_t0`..`_t2` of line 0 are three different voices for the same sentence |
| `moss/moss-plain_*` | MOSS-TTS Local 1.7B, text only, no reference voice |
| `moss/moss-langtag_cs_*` | MOSS-TTS Local 1.7B, Czech with the language tag "Czech" |
| `moss/moss-ref_*` | MOSS-TTS Local 1.7B, cloned from a reference clip |
| `moss/moss-reflang_cs_*` | MOSS-TTS Local 1.7B, cloned from a reference clip and with the Czech language tag |
| `piper/piper-jirka_cs_*` | Piper `cs_CZ-jirka-medium`, Czech only, one fixed voice |

File names end with the sentence number (0 to 5) and take number. Sentences:

| # | English | Czech |
|---|---|---|
| 0 | At the edge of the reef, the sun has barely reached the water, and the whole wall is waking up. | Na okraji útesu sotva dosáhlo slunce k hladině a celá stěna se probouzí. |
| 1 | From the open sea a manta ray glides in, as unhurried as it has been for millions of years. | Z otevřeného moře připlouvá manta, stejně nespěchavě jako už miliony let. |
| 2 | The small fish do not flee. They have learned that stillness is the best defence. | Malé rybky neutíkají. Naučily se, že nejlepší obranou je klid. |
| 3 | As night falls, the corals open their tentacles, and the reef begins to glow. | S příchodem noci korály otevírají svá chapadélka a útes se rozzáří. |
| 4 | In a single square metre of reef, more than a hundred species may live side by side. | Na jediném čtverečním metru útesu může vedle sebe žít přes sto druhů. |
| 5 | In 2026, fourteen species of coral and 130 species of fish were counted on the reef. | V roce 2026 se na útesu napočítalo čtrnáct druhů korálů a 130 druhů ryb. |

## Files

- [moss/moss-langtag_cs_0_t0.m4a](moss/moss-langtag_cs_0_t0.m4a)
- [moss/moss-langtag_cs_1_t0.m4a](moss/moss-langtag_cs_1_t0.m4a)
- [moss/moss-langtag_cs_2_t0.m4a](moss/moss-langtag_cs_2_t0.m4a)
- [moss/moss-langtag_cs_3_t0.m4a](moss/moss-langtag_cs_3_t0.m4a)
- [moss/moss-langtag_cs_4_t0.m4a](moss/moss-langtag_cs_4_t0.m4a)
- [moss/moss-langtag_cs_5_t0.m4a](moss/moss-langtag_cs_5_t0.m4a)
- [moss/moss-plain_cs_0_t0.m4a](moss/moss-plain_cs_0_t0.m4a)
- [moss/moss-plain_cs_1_t0.m4a](moss/moss-plain_cs_1_t0.m4a)
- [moss/moss-plain_cs_2_t0.m4a](moss/moss-plain_cs_2_t0.m4a)
- [moss/moss-plain_cs_3_t0.m4a](moss/moss-plain_cs_3_t0.m4a)
- [moss/moss-plain_cs_4_t0.m4a](moss/moss-plain_cs_4_t0.m4a)
- [moss/moss-plain_cs_5_t0.m4a](moss/moss-plain_cs_5_t0.m4a)
- [moss/moss-plain_en_0_t0.m4a](moss/moss-plain_en_0_t0.m4a)
- [moss/moss-plain_en_1_t0.m4a](moss/moss-plain_en_1_t0.m4a)
- [moss/moss-plain_en_2_t0.m4a](moss/moss-plain_en_2_t0.m4a)
- [moss/moss-plain_en_3_t0.m4a](moss/moss-plain_en_3_t0.m4a)
- [moss/moss-plain_en_4_t0.m4a](moss/moss-plain_en_4_t0.m4a)
- [moss/moss-plain_en_5_t0.m4a](moss/moss-plain_en_5_t0.m4a)
- [moss/moss-ref_cs_0_t0.m4a](moss/moss-ref_cs_0_t0.m4a)
- [moss/moss-ref_cs_1_t0.m4a](moss/moss-ref_cs_1_t0.m4a)
- [moss/moss-ref_cs_2_t0.m4a](moss/moss-ref_cs_2_t0.m4a)
- [moss/moss-ref_cs_3_t0.m4a](moss/moss-ref_cs_3_t0.m4a)
- [moss/moss-ref_cs_4_t0.m4a](moss/moss-ref_cs_4_t0.m4a)
- [moss/moss-ref_cs_5_t0.m4a](moss/moss-ref_cs_5_t0.m4a)
- [moss/moss-ref_en_0_t0.m4a](moss/moss-ref_en_0_t0.m4a)
- [moss/moss-ref_en_1_t0.m4a](moss/moss-ref_en_1_t0.m4a)
- [moss/moss-ref_en_2_t0.m4a](moss/moss-ref_en_2_t0.m4a)
- [moss/moss-ref_en_3_t0.m4a](moss/moss-ref_en_3_t0.m4a)
- [moss/moss-ref_en_4_t0.m4a](moss/moss-ref_en_4_t0.m4a)
- [moss/moss-ref_en_5_t0.m4a](moss/moss-ref_en_5_t0.m4a)
- [moss/moss-reflang_cs_0_t0.m4a](moss/moss-reflang_cs_0_t0.m4a)
- [moss/moss-reflang_cs_1_t0.m4a](moss/moss-reflang_cs_1_t0.m4a)
- [moss/moss-reflang_cs_2_t0.m4a](moss/moss-reflang_cs_2_t0.m4a)
- [moss/moss-reflang_cs_3_t0.m4a](moss/moss-reflang_cs_3_t0.m4a)
- [moss/moss-reflang_cs_4_t0.m4a](moss/moss-reflang_cs_4_t0.m4a)
- [moss/moss-reflang_cs_5_t0.m4a](moss/moss-reflang_cs_5_t0.m4a)
- [piper/piper-jirka_cs_0_t0.m4a](piper/piper-jirka_cs_0_t0.m4a)
- [piper/piper-jirka_cs_1_t0.m4a](piper/piper-jirka_cs_1_t0.m4a)
- [piper/piper-jirka_cs_2_t0.m4a](piper/piper-jirka_cs_2_t0.m4a)
- [piper/piper-jirka_cs_3_t0.m4a](piper/piper-jirka_cs_3_t0.m4a)
- [piper/piper-jirka_cs_4_t0.m4a](piper/piper-jirka_cs_4_t0.m4a)
- [piper/piper-jirka_cs_5_t0.m4a](piper/piper-jirka_cs_5_t0.m4a)
- [qwen/voicedesign_en_0_t0.m4a](qwen/voicedesign_en_0_t0.m4a)
- [qwen/voicedesign_en_0_t1.m4a](qwen/voicedesign_en_0_t1.m4a)
- [qwen/voicedesign_en_0_t2.m4a](qwen/voicedesign_en_0_t2.m4a)
- [qwen/voicedesign_en_1_t0.m4a](qwen/voicedesign_en_1_t0.m4a)
- [qwen/voicedesign_en_2_t0.m4a](qwen/voicedesign_en_2_t0.m4a)
- [qwen/voicedesign_en_3_t0.m4a](qwen/voicedesign_en_3_t0.m4a)
- [qwen/voicedesign_en_4_t0.m4a](qwen/voicedesign_en_4_t0.m4a)
- [qwen/voicedesign_en_5_t0.m4a](qwen/voicedesign_en_5_t0.m4a)
