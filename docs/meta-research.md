# Pesquisa Real de Meta — Wild Rift (Final de 2026 / Transição Patch 8.0)

Documento gerado na **Fase 1** da refatoração do RiftDiff antes de alterar código de UI ou motor.

## 1. Patch Atual, Missões de Rota e 7º Slot de Item

Fontes consultadas: *WildRiftGuides*, *WildRiftFire*, *WildRiftCore* e notas oficiais do Wild Rift (ciclo 6.x → 7.x → preview Patch 8.0).

### Mecânica de Missão de Rota (Role Quests — Patch 8.0)
Ao acumular **1.000 pontos de missão** em ações da rota atribuída (farm, placas de torre, monstros épicos, abates/assistências), cada posição destrava um benefício estrutural próprio:

| Rota | Recompensa da Missão de Rota |
| --- | --- |
| **Dragão (ADC)** | **Libera o 7º slot de item** (6 itens completos + 1 bota/encantamento) e geração extra de ouro no late game. |
| **Barão** | Eleva o teto de nível para **18**, concede XP bônus e aprimora feitiços (ex.: escudo no Teleporte / menor recarga de Flash). |
| **Selva** | Evolui o **Golpear (Smite)** para uso escalado contra campeões. |
| **Meio** | Aprimoramentos de habilidades, mobilidade e Aceleração de Habilidade. |
| **Suporte** | Upgrades avançados de item de suporte e visão aprimorada (Sentinelas Zumbi). |

> **Impacto na arquitetura do RiftDiff**:
> O HUD e o `buildEngine.ts` passam a operar nativamente com **6 slots padrão (5 itens completos + 1 bota/encantamento)** e um **toggle de 7º Slot (Missão de Rota / Dragão)** que libera o 6º item completo sem quebrar a regra de passivas únicas (`passiveGroup`).

---

## 2. Regras Reais de Itemização (High Elo / WildRiftFire / Servidor Chinês)

### Mudanças críticas de itens no Wild Rift
- **Faca de Statikk (rework On-Hit híbrido)**: 40 AD, 40 AP, 30% Vel. Ataque, 4% Vel. Mov.; o raio energizado aplica efeitos ao contato (*on-hit*). Excelente 1º item em rotas de pressão de wave/poke ou para evoluir habilidades da Kai'Sa.
- **Mata-Cráquens (Kraken Slayer)**: agora existe como **item completo** no Wild Rift (45 AD, 35% Vel. Ataque; dano físico bônus escalado pela Vida perdida a cada 3º ataque).
- **Lâmina da Fúria de Guinsoo**: item âncora *on-hit* (efeito fantasma no 3º golpe duplica procs de BotRK, Terminus, Statikk e passiva da Kai'Sa).
- **Terminus**: penetração híbrida (Armadura + MR) + resistências defensivas acumulativas para front-to-back contra tanques.
- **Céu Dividido (Sundered Sky)**, **Lança de Shojin**, **Eclipse**, **Malevolência (Malignance)**, **Armadilha Yordle (Yordle Trap)**, **Orbe do Infinito**, **Tridente Oceânico**, **Refletor Cristalino** e **Voto do Protetor** são itens reais ativos no ecossistema WR.
- **Trava de Passivas Únicas (`passiveGroup`)**:
  - `lifeline`: *Arco-Escudo Imortal*, *Sinal de Sterak*, *Mandíbula de Malmortius* — **nunca** juntos.
  - `spellblade`: *Força da Trindade*, *Ruptor Divino*, *Perdição de Lich*, *Colhedor de Essência* — **nunca** juntos.
  - `last_whisper`: *Lembrete Mortal*, *Rancor de Serylda* — **nunca** juntos.
  - `grievous`: *Lembrete Mortal*, *Serrespada Quimiopunk*, *Morellonomicon*, *Armadura de Espinhos* — evita desperdício de 2 fontes pagas de Feridas Dolorosas.
  - `energized`: *Canhão Fumegante*, *Faca de Statikk* (alertado quando relevante).

### Padrões obrigatórios aplicados nos 30 campeões
- **Kai'Sa (`marksman`, Dragão)**:
  - *1º Item (`starterChoices`)*: **Mata-Cráquens** (trocas longas / all-in) ou **Faca de Statikk** (waveclear / pressão de poke).
  - *2º Item (`anchorItems`)*: **Lâmina da Fúria de Guinsoo**.
  - *Ramos (`branches`)*:
    1. `on_hit_anti_tank`: **Espada do Rei Destruído + Terminus + Arco-Escudo Imortal/Anjo Guardião**.
    2. `ap_flex`: **Dente de Nashor + Orbe do Infinito + Capuz de Rabadon** (ativado automaticamente quando o time aliado falta dano AP).
    3. `anti_burst`: **Arco-Escudo Imortal + Limite da Razão / Anjo Guardião**.
- **Yasuo (`skirmisher`, Melee — NUNCA "Backline")**:
  - *1º Item (`starterChoices`)*: **Espada do Rei Destruído** (sustentação e *on-hit* contra bruisers/tanks) ou **Faca de Statikk** / **Arco-Escudo Imortal** (crítico + Vel. Ataque — **PROIBIDO** rushar Gume do Infinito no 1º slot).
  - *Passiva única*: se escolher **Arco-Escudo Imortal**, **Sinal de Sterak** e **Mandíbula de Malmortius** são bloqueados matematicamente (`passiveGroup: 'lifeline'`).
- **Demais rotas (28 campeões)** revisadas com `combatRole` correto:
  - Barão: Darius (`frontline`), Aatrox (`skirmisher`), Garen (`frontline`), Sett (`frontline`), Ornn (`engage`), Fiora (`skirmisher`).
  - Selva: Lee Sin (`skirmisher`), Viego (`skirmisher`), Amumu (`engage`), Evelynn (`assassin`), Kha'Zix (`assassin`), Vi (`engage`).
  - Meio: Ahri (`assassin`), Zed (`assassin`), Lux (`control_mage`), Syndra (`control_mage`), Yasuo (`skirmisher`), Orianna (`control_mage`).
  - Dragão: Kai'Sa (`marksman`), Caitlyn (`marksman`), Ezreal (`marksman`), Jinx (`marksman`), Xayah (`marksman`), Varus (`marksman`).
  - Suporte: Nautilus (`engage`), Leona (`engage`), Lulu (`enchanter`), Soraka (`enchanter`), Thresh (`engage`), Karma (`enchanter`).

---

## 3. Fontes de Mídia Verificadas (HTTP 200)

- **Splash Arts (Hero do HUD)**: `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/{ddragonKey}_0.jpg`
- **Retratos Quadrados**: `https://ddragon.leagueoflegends.com/cdn/16.24.1/img/champion/{ddragonKey}.png`
- **Itens/Botas/Runas compartilhados**: Riot Data Dragon `16.24.1` (`/img/item/{id}.png` e `/cdn/img/perk-images/...`).
- **Itens, Encantamentos e Runas exclusivos do Wild Rift**: `https://www.wildriftfire.com/images/items/{slug}.png` e `.../images/runes/{slug}.png` (todos os 8 encantamentos confirmados HTTP 200: `stasis`, `quicksilver`, `gargoyle`, `repulsor`, `locket`, `protobelt`, `glorious`, `teleport`).
- Script de auditoria contínua: `scripts/verifyAssets.ts` (executar com `npm.cmd run verify-assets`).

---

## 4. Elenco Completo Oficial (144 Campeões — Dezembro 2026)

- **Fonte oficial de elenco**: `https://game.gtimg.cn/images/lgamem/act/lrlib/js/heroList/hero_list.js` — **144 campeões oficiais do Wild Rift** até o Patch 7.3 (dezembro/2026), garantindo zero campeões exclusivos do LoL de PC.
- **Fonte oficial de meta CN**: `https://mlol.qt.qq.com/go/lgame_battle_info/hero_rank_list_v2` (stats ranqueados `dtstatdate: 20261221`, média Diamond+/Master+ para `winRateBase`, `pickRateCN`, `banRateCN`, `tier` e `baseMetaScore`).
- **Atualização por patch**: rodar `npm.cmd run sync-meta` (`scripts/syncMetaCN.ts`), que atualiza apenas os números de meta preservando todas as `buildTrees`, `counters`, `synergies` e `timeline` calibrados.
- **Mídia de campeão exclusivo Wild Rift**: `Norra` (`10166`) utiliza `avatarUrl` e `splashUrl` oficiais do CDN da Tencent (`game.gtimg.cn`); os outros 143 campeões usam Riot Data Dragon `16.24.1` (PT-BR).
- **Distribuição por rota principal**: Barão `31` · Selva `30` · Meio `37` · Dragão `23` · Suporte `23`.

---

## 5. Atualização Completa para o Patch 7.3 Real (Dezembro 2026)

Após cruzar os arquivos oficiais da Tencent de **03/12/2026** (`equip.js` e `rune.js` v7.3) com os 144 guias ativos do **WildRiftFire Patch 7.3i**, todo o catálogo foi alinhado ao jogo ao vivo:

- **Botas Tier 3 + Itens Ativos Independentes (Patch 7.2 → 7.3)**:
  - As **7 botas** (`boots.json`) agora evoluem aos **10 minutos para Botas Noxianas Tier 3** (*Botas Blindadas Noxianas*, *Esmagador Acorrentado*, *Lucidez Escarlate*, *Botas da Psicomancia*, *Botas Imortais*, *Grevas de Canhão*, *Quebra-Armadura*).
  - Os antigos encantamentos migraram para **11 Itens Ativos independentes** em `items.json` (`Ampulheta de Zhonya`, `Força do Vendaval`, `Quebrapassos`, `Hemodrenário`, `Cimitarra Mercurial`, `Placa Gargolítica`, `Protocinturão Hextec`, `Medalhão dos Solari`, `Redenção`, `Hino Bélico de Shurelya`, `Bênção de Mikael`) protegidos por `passiveGroup: "active"` (máximo de 1 ativo por build).
- **Novos Itens & Runas Patch 7.3**:
  - Catálogo expandido para **111 itens** (incluindo `Flechatroz de Yun Tal`, `Hexópticos C44`, `Virolas Caça-Demônios`, `Tocha de Fogo Negro`, `Ímpeto Tempestuoso`, `Crepúsculo e Alvorada`, `Florescer Sombrio`, `Diadema das Canções`, `Ecos de Helia`, `Resplendor Vazio`, `Desespero Eterno`, `Cota de Sangue do Suserano`, `Virtude Radiante`, `Manto da 12ª Hora`, `Maldição do Sangue`, `Eclipse`, `Céu Dividido`, `Mata-Cráquens`) e **51 runas** nas 4 árvores oficiais (`Precisão`, `Dominação`, `Determinação`, `Feitiçaria` + **13 Runas Essenciais** incluindo `Empoderamento`, `Colheita Sombria`, `Ímpeto Gradual`, `Soberano Glacial`, `Guardião`).
- **Modo First Pick (Blind) + Transparência de Telemetria**:
  - `draftScorer.ts` agora avalia `blindSafety` (ausência de hard counters, flex multi-rota, waveclear/anti-dive/peel e presença no meta CN) quando `enemyCount === 0` ou o usuário ativa o toggle **`First Pick`**.
  - Cards exibem rótulo explícito (`Blind Safe` / `Vantagem`) sob a porcentagem e **`WR Meta`** real do servidor CN junto ao arquétipo.

