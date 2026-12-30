# Graph Report - techgames  (2026-12-30)

## Corpus Check
- 95 files · ~268,788 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .xml 1)

## Summary
- 500 nodes · 942 edges · 20 communities (15 shown, 5 thin omitted)
- Extraction: 91% EXTRACTED · 9% INFERRED · 0% AMBIGUOUS · INFERRED: 88 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `49a03277`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- byteclub-logic.js
- helpers.js
- game-manager.js
- creategame-renderer.js
- fuzznet-logic.js
- getting-started.test.js
- Deploying to a Digital Ocean Droplet
- ArticleParser
- grovers-logic.js
- package.json
- server.js
- lobby.js
- server.js
- init
- create
- security-culture-showcase.js
- observer.js
- getting-started.js
- CLAUDE.md

## God Nodes (most connected - your core abstractions)
1. `bcHandleAction()` - 31 edges
2. `server` - 25 edges
3. `handleMessage()` - 24 edges
4. `bcBroadcastState()` - 16 edges
5. `executeBotTurn()` - 15 edges
6. `processAction()` - 15 edges
7. `_el()` - 14 edges
8. `bcFinishPlay()` - 13 edges
9. `bcLog()` - 13 edges
10. `setTimer()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `server` --calls--> `renderHub()`  [EXTRACTED]
  server.js → games/marketing-hub-renderer.js
- `server` --calls--> `getMounts()`  [EXTRACTED]
  server.js → games/creategame-renderer.js
- `server` --calls--> `injectInto()`  [EXTRACTED]
  server.js → games/creategame-renderer.js
- `server` --calls--> `getMounts()`  [EXTRACTED]
  server.js → games/interactive-tutorial-renderer.js
- `server` --calls--> `injectInto()`  [EXTRACTED]
  server.js → games/interactive-tutorial-renderer.js

## Import Cycles
- None detected.

## Communities (20 total, 5 thin omitted)

### Community 0 - "byteclub-logic.js"
Cohesion: 0.12
Nodes (49): BC_ACTION_CARDS, BC_ACTION_OBJ_CARD, BC_ATTACK_TYPES, BC_DEFEND_TYPES, BC_GOVERN_CARD, bcBeginCancelNotice(), bcBotContinueTurn(), bcBotDiscard() (+41 more)

### Community 1 - "helpers.js"
Cohesion: 0.07
Nodes (29): rooms, wsData, wss, assert, { describe, it, before, after }, assert, { describe, it, before, after }, assert (+21 more)

### Community 2 - "game-manager.js"
Cohesion: 0.12
Nodes (31): isRematch(), trackEvent(), broadcastLobby(), broadcastToRoom(), COLOR_INFO, DEFAULT_COLORS, fs, GAME_REGISTRY (+23 more)

### Community 3 - "creategame-renderer.js"
Cohesion: 0.07
Nodes (39): _dataCache, DEFAULT_COLORS, discoverGames(), fs, getMounts(), getRegisteredKeys(), injectInto(), loadGameData() (+31 more)

### Community 4 - "fuzznet-logic.js"
Cohesion: 0.11
Nodes (37): ANIMAL_LOG, botPickBackprop(), botPickBestPath(), botPickDataNode(), botPickNode(), botPickOverfitEdge(), botPickTestAnimal(), botShouldUseClean() (+29 more)

### Community 5 - "getting-started.test.js"
Cohesion: 0.05
Nodes (24): assert, assessment(), assessmentScript, contactHtml, contactScript, fs, offerings, path (+16 more)

### Community 6 - "Deploying to a Digital Ocean Droplet"
Cohesion: 0.07
Nodes (29): 1. Create a Droplet, 2. SSH into the Droplet, 3. Install Node.js, 4. Install PM2 (process manager), 5. Clone the Repository from GitHub, 6. Start the Server with PM2, 7. Open the Firewall, 8. Point a Custom Domain (optional) (+21 more)

### Community 8 - "grovers-logic.js"
Cohesion: 0.17
Nodes (20): buildClue(), buildNum(), buildStateMsg(), CLUE_MAP, CLUES, countBlocks(), _finishVoting(), gsBotReasonAndUpdate() (+12 more)

### Community 9 - "package.json"
Cohesion: 0.11
Nodes (21): dependencies, dotenv@^17.4.1, googleapis@^171.4.0, nodemailer@^8.0.5, ws@^8.16.0, name, private, scripts (+13 more)

### Community 10 - "server.js"
Cohesion: 0.07
Nodes (34): fs, http, path, server, _dataCache, discoverHubs(), fs, getHubRoutes() (+26 more)

### Community 11 - "lobby.js"
Cohesion: 0.32
Nodes (16): checkRoom(), createRoom(), _el(), handleRoomInfo(), _highlightColors(), init(), joinRoom(), _renderJoinColors() (+8 more)

### Community 12 - "server.js"
Cohesion: 0.08
Nodes (34): bucketIdx(), crypto, fs, getMetrics(), handleAdminExportCSV(), handleAdminMetrics(), handleTrack(), knownVisitors (+26 more)

### Community 15 - "init"
Cohesion: 0.33
Nodes (8): buildList(), buildNode(), currentSlug(), findPath(), init(), injectStyles(), resetToDefault(), setAllOpen()

### Community 17 - "create"
Cohesion: 0.28
Nodes (4): create(), connect(), _dispatch(), _wsUrl()

### Community 18 - "security-culture-showcase.js"
Cohesion: 0.46
Nodes (6): cycle(), isWide(), layoutVertical(), nextImage(), renderTrack(), slotCount()

## Knowledge Gaps
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `ws` connect `package.json` to `helpers.js`, `server.js`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Should `byteclub-logic.js` be split into smaller, more focused modules?**
  _Cohesion score 0.11990950226244344 - nodes in this community are weakly interconnected._
- **Why does `handleMessage()` connect `game-manager.js` to `byteclub-logic.js`, `fuzznet-logic.js`, `grovers-logic.js`, `server.js`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `helpers.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06561085972850679 - nodes in this community are weakly interconnected._
- **Why does `server` connect `server.js` to `helpers.js`, `game-manager.js`, `creategame-renderer.js`, `server.js`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `game-manager.js` be split into smaller, more focused modules?**
  _Cohesion score 0.11742424242424243 - nodes in this community are weakly interconnected._
- **Should `creategame-renderer.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06763285024154589 - nodes in this community are weakly interconnected._