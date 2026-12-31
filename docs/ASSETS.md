# Artwork catalog

The production artwork is organized by type under `assets/`. Descriptive kebab-case filenames replace the old `designer_*`, `ad3_*` and `dd_*` coordinate names. Git moves reuse the exact existing image blobs. The 75 avatars, six frames and 175 marker graphics total 256 registered PNGs. This count excludes landing artwork, logos and UI decorations.

| Folder | Contents | Count |
|---|---|---:|
| `assets/avatars/` | Illustrated profile avatars | 75 |
| `assets/frames/` | Profile frames | 6 |
| `assets/markers/` | Location marker artwork | 175 |

`puja-art.js` maps stable IDs to filenames. Existing Firestore `category`/`customEmoji` values and Supabase avatar/frame IDs keep working; the filenames are not stored account IDs. Do not change IDs when replacing artwork. This change requires no database migration or Edge Function modification. It adds marker types, not fabricated geographic locations.

## New location marker designs

The names describe illustrated subjects rather than verified physical monuments. Bankim Chandra Chattopadhyay's illustration is named as confirmed by the project author. One remaining ambiguous statue illustration uses a neutral name pending confirmation.

| Supplied image | Display name | Category | File |
|---|---|---|---|
| `new_r1_c1.png` | Rabindranath Tagore Statue | `statue_tagore` | `tagore-statue.png` |
| `new_r1_c2.png` | Swami Vivekananda Statue | `statue_vivekananda` | `vivekananda-statue.png` |
| `new_r1_c3.png` | Netaji Subhas Chandra Bose Statue | `statue_netaji` | `netaji-statue.png` |
| `new_r1_c4.png` | Mahatma Gandhi Statue | `statue_gandhi` | `gandhi-statue.png` |
| `new_r1_c5.png` | B. R. Ambedkar Statue | `statue_ambedkar` | `ambedkar-statue.png` |
| `new_r2_c1.png` | Ishwar Chandra Vidyasagar Statue | `statue_vidyasagar` | `vidyasagar-statue.png` |
| `new_r2_c2.png` | Kazi Nazrul Islam Statue | `statue_nazrul` | `nazrul-statue.png` |
| `new_r2_c3.png` | Historical Figure Statue (Turban) | `statue_historical_figure` | `historical-figure-statue.png` |
| `new_r2_c4.png` | Bankim Chandra Chattopadhyay Statue | `statue_traditional_scholar` | `bankim-chandra-chattopadhyay-statue.png` |
| `new_r2_c5.png` | Sardar Vallabhbhai Patel Statue | `statue_patel` | `patel-statue.png` |
| `new_r3_c1.png` | Chhatrapati Shivaji Maharaj Statue | `statue_shivaji` | `shivaji-statue.png` |
| `new_r3_c2.png` | Airport / Air Terminal | `airport` | `airport.png` |
| `new_r3_c3.png` | Rani Lakshmibai Statue | `statue_lakshmibai` | `rani-lakshmibai-statue.png` |
| `new_r3_c4.png` | Bhagat Singh Statue | `statue_bhagat_singh` | `bhagat-singh-statue.png` |
| `new_r3_c5.png` | A. P. J. Abdul Kalam Statue | `statue_abdul_kalam` | `abdul-kalam-statue.png` |
| `new_r4_c1.png` | Birsa Munda Statue | `statue_birsa_munda` | `birsa-munda-statue.png` |
| `new_r4_c2.png` | Ferry Terminal / Jetty | `ferry_terminal` | `ferry-terminal.png` |
| `new_r4_c3.png` | River Ghat / Bathing Ghat | `river_ghat` | `river-ghat.png` |
| `new_r4_c4.png` | Toto / E-Rickshaw Stand | `e_rickshaw_stand` | `e-rickshaw-stand.png` |
| `new_r4_c5.png` | Auto Rickshaw Stand | `auto_rickshaw_stand` | `auto-rickshaw-stand.png` |
| `new_r5_c1.png` | Tram Stop | `tram_stop` | `tram-stop.png` |
| `new_r5_c2.png` | Clock Tower | `clock_tower` | `clock-tower.png` |
| `new_r5_c3.png` | Eternal Flame Memorial | `eternal_flame_memorial` | `eternal-flame-memorial.png` |
| `new_r5_c4.png` | Nataraja Sculpture | `nataraja_sculpture` | `nataraja-sculpture.png` |
| `new_r5_c5.png` | Memorial Monument | `memorial_monument` | `memorial-monument.png` |

Find them in Add/Edit Location, Map Spot Filters → Heritage & Landmarks or Travel & Transport, and the searchable custom artwork picker. Place a real pin only after verifying its correct coordinates and details.
