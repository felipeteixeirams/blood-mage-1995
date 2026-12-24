# Scripts de Arte, Sprites e Áudio

**Mestre:** [operations](README.md)
**Status:** verificado
**Verificado em:** 2026-12-24
**Método:** estático
**Fonte:** `.claude/skills/spritecook-integration/SKILL.md`, `.husky/pre-commit`, `public/audio_samples/`, `scripts/`

Nota de verificação: por leitura estática do código, `package.json`, `.husky/pre-commit` e `.gitignore`. Nenhum script foi executado: comportamento em execução, créditos consumidos e dependência do ImageMagick/`unzip` no ambiente: não verificados.

Scripts de `scripts/` que geram ou importam assets. Todos são manuais, exceto `render_bgm_samples.cjs` (`pnpm run audio:render`). Os demais arquivos de `scripts/` (verificação, build, docs, `find_dead_code.cjs`, `post-merge.sh`, `.py`) não geram assets e estão em [build-scripts.md](build-scripts.md). O hook `.husky/pre-commit` roda só `docs:check` e `verify`; nenhum script deste doc roda em hook. Regras de binários e spritesheet: `CLAUDE.md` e [../troubleshooting/spritesheet-jogador-celulas-48-vs-68.md](../troubleshooting/spritesheet-jogador-celulas-48-vs-68.md).

| Script | O que faz | Entradas | Saídas | Quem chama | Em uso? (evidência) | Efeitos / segredos |
|---|---|---|---|---|---|---|
| `build_bloodmage_spritesheet.cjs [pasta]` | Monta o spritesheet do jogador a partir do export do PixelLab: grade 8x17 de células 68x68 (544x1156): linha 0 idle, 1-8 walk, 9-16 cast (cast opcional) | `sprites_importados/blood_mage_v2` (padrão) com `Idle/rotations`, `Idle/animations/Walking`, `casting_a_fireball` | `public/assets/sprites/player/bloodmage.png` | Manual | Origem oficial segundo `CLAUDE.md`; sem referência em `package.json` ou hook; `sprites_importados/` não existe no checkout (gitignored), então rodar exige reimportar | Sobrescreve o PNG do jogador; exit 1 em erro |
| `generate_bloodmage_spritesheet.cjs` | Gera spritesheet procedural (pixels em código): 8 colunas x 9 linhas de 68x68 (544x612) | Nenhuma | `public/assets/sprites/player/bloodmage.png` | Manual | Só emergência (`CLAUDE.md`); layout (9 linhas) difere do script oficial (17 linhas) | Sobrescreve o PNG do jogador |
| `stitch_pixellab_bloodmage.cjs` | Costura idle + walk do PixelLab em 8x9 de células 48x48 (384x432) | `sprites_importados/blood_mage/Idle` (relativo ao cwd), dep. `pngjs` | `public/assets/sprites/player/bloodmage.png` | Manual | Provavelmente legado: células 48 contra 68 do script oficial; sem referência em `package.json` | Sobrescreve o PNG do jogador. Suspeito: mesmo destino com grade incompatível |
| `pixellab_client.cjs` | Cliente do PixelLab: `balance`, `list`, `get <id>`, `download <id> [dir]`, `create-character --description --directions`, `animate --character-id --template` | `process.argv`; chama `https://api.pixellab.ai/mcp` | Download em `sprites_importados/<id>` (padrão), extraído via `child_process` | Manual; citado em `.gitignore` como forma de recriar `sprites_importados/` | Sim (referência em `.gitignore`); execução não verificada | Variável `PIXELLAB_API_KEY`. **Suspeito:** há um token padrão (`DEFAULT_TOKEN`) escrito no arquivo, usado quando a variável falta; criar personagem e animar consomem créditos |
| `fetch-spritecook-sprite.cjs` | Gera sprite no SpriteCook e baixa o PNG (buffer binário) | `--prompt`, `--output`, `--type` (padrão `sprite`); `https://api.spritecook.ai/v1/api/generate-sync` | Arquivo em `--output` (ex.: `public/assets/sprites/enemies/...`) | Manual; citado em `.claude/skills/spritecook-integration/SKILL.md` | Sim (skill do repositório); execução não verificada | Variável `SPRITECOOK_API_KEY`; consome créditos |
| `generate_chest_assets.cjs` | Desenha o baú proceduralmente (48x48): um mestre e 8 direções | Nenhuma (dep. `pngjs`) | `public/assets/sprites/items/chest.png` e `items/chest/<direção>.png` (8 arquivos) | Manual | Sem referência fora do arquivo; não verificado se os PNGs atuais vêm dele | Sobrescreve os PNGs do baú; usa `process.cwd()` |
| `generate-icons.cjs` | Gera os 7 PNGs de ícone com o busto do mago | `public/assets/sprites/player/bloodmage.png` (dep. `pngjs`) | `public/icon-*.png`, `apple-touch-icon.png`, `favicon.png` | Manual | Sim: `appIcons.test.ts` | Sobrescreve os ícones |
| `generate_pwa_icons.cjs` | Desenha ícones PWA proceduralmente | Nenhuma (dep. `pngjs`) | `public/icon-192.png`, `public/icon-512.png`, `public/icon-512-maskable.png` | Manual | Os ícones existem em `public/`; não verificado se vêm do script | Sobrescreve os ícones; usa `process.cwd()` **Antigo: se rodado, sobrescreve ícones novos com a arte antiga.** |
| `generate_animated_gifs.cjs` | Gera o retrato animado `bloodmage_showcase.gif` (68x68) a partir do spritesheet oficial | `public/assets/sprites/player/bloodmage.png` | `public/assets/sprites/player/animated/bloodmage_showcase.gif` | Manual | Sim: `showcaseGif.test.ts` compara os bytes com a saída do gerador | Sobrescreve o GIF; usa `pngjs` e `omggif` |
| `render_bgm_samples.cjs` | Renderiza offline as trilhas procedurais em WAV 16 bits, 44,1 kHz | Nenhuma | `public/audio_samples/`: `catacombs_floor1.wav`, `sanctuary_floor3.wav`, `boss_plutonia.wav`, `catacombs_muffled_inventory.wav`, `boss_panic_low_hp.wav` | `package.json` (`audio:render`) | Sim (`package.json`); os 5 WAVs existem | Sobrescreve os WAVs. O comentário do cabeçalho cita `catacombs_muffled.wav`, mas o `id` no código é `catacombs_muffled_inventory.wav` |

## Pontos a saber

- Os três geradores de `bloodmage.png` escrevem no mesmo caminho; `verify-assets.cjs` valida magic bytes e dimensões IHDR de todo PNG e o grid contra `frameWidth`/`frameHeight` do manifesto, mas não sabe qual script gerou o arquivo (ver [build-scripts.md](build-scripts.md)).
- `generate_animated_gifs.cjs` depende de `bloodmage.png`: depois de refazer o spritesheet, rode-o de novo.
- `sprites_importados/` é gitignored e hoje ausente; `pixellab_client.cjs download` recria a pasta (comentário em `.gitignore`).
- `generate_chest_assets.cjs`, `generate_pwa_icons.cjs` e `stitch_pixellab_bloodmage.cjs` usam `process.cwd()` e `pngjs` (em `package.json`): rodar da raiz do repositório.

## Onde fica no código

`scripts/*.cjs` listados acima, `public/assets/sprites/player/`, `public/assets/sprites/items/`, `public/audio_samples/`, `public/icon-*.png`, `.gitignore` (`sprites_importados/`), `.claude/skills/spritecook-integration/SKILL.md`.

Relacionados: [build-scripts.md](build-scripts.md), [../troubleshooting/spritesheet-jogador-celulas-48-vs-68.md](../troubleshooting/spritesheet-jogador-celulas-48-vs-68.md), [../troubleshooting/png-corrompido-utf8.md](../troubleshooting/png-corrompido-utf8.md)
