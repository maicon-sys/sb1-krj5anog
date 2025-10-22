import './style.css'
import { BIOMAS, createDeck, createDeckForPlayers, shuffleDeck, GameManager, showMessage } from './game.js'

function addActionLog(message, type = 'info') {
  const state = getGameState()
  const timestamp = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

  state.actionLog = state.actionLog || []
  state.actionLog.push({ message, type, timestamp })

  if (state.actionLog.length > 50) {
    state.actionLog.shift()
  }

  updateActionLog()
}

function updateActionLog() {
  const logEl = document.getElementById('action-log')
  if (!logEl) return

  const state = getGameState()
  const logs = state.actionLog || []

  if (logs.length === 0) {
    logEl.innerHTML = '<div style="opacity: 0.5; text-align: center;">Aguardando ações...</div>'
    return
  }

  logEl.innerHTML = logs.slice(-10).reverse().map(log => {
    let color = '#ffffff'
    if (log.type === 'sorte') color = '#fbbf24'
    if (log.type === 'azar') color = '#dc2626'
    if (log.type === 'success') color = '#4ade80'

    return `<div style="color: ${color}; margin-bottom: 5px;"><span style="opacity: 0.5;">[${log.timestamp}]</span> ${log.message}</div>`
  }).join('')

  logEl.scrollTop = 0
}

let gameManager = null
let localGameState = {
  players: [],
  currentPlayerIndex: 0,
  deck: [],
  selectedBioma: null,
  actionTaken: false,
  skipNextTurn: {},
  waitingForAction: false,
  activeAzarCards: {},
  blockedPlayers: {},
  actionLog: []
}

function checkRoomCodeInURL() {
  const urlParams = new URLSearchParams(window.location.search)
  const roomCode = urlParams.get('sala')

  if (roomCode) {
    setTimeout(() => {
      document.getElementById('home-screen').classList.remove('active')
      document.getElementById('multiplayer-options-screen').classList.remove('active')
      document.getElementById('multiplayer-menu').classList.add('active')
      document.getElementById('multiplayer-title').textContent = 'ENTRAR EM SALA'
      document.getElementById('create-room-section').style.display = 'none'
      document.getElementById('join-room-section').style.display = 'block'
      document.getElementById('room-code-input').value = roomCode
      showMessage(`Código da sala detectado: ${roomCode}`)
    }, 100)
  }
}

function initGame() {
  document.querySelector('#app').innerHTML = `
    <div id="home-screen" class="screen active">
      <h1 class="title">JOGO BIOMA</h1>
      <p class="subtitle">Restaure o equilíbrio dos ecossistemas brasileiros</p>
      <div style="display: flex; flex-direction: column; gap: 15px; max-width: 400px;">
        <button class="btn" onclick="window.showBotSelection()">JOGAR vs IA</button>
        <button class="btn" style="background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%);" onclick="window.showMultiplayerOptions()">JOGAR ONLINE</button>
      </div>
    </div>

    <div id="bot-selection-screen" class="screen">
      <h1 class="title">QUANTOS BOTS?</h1>
      <p class="subtitle">Escolha quantos oponentes IA você quer enfrentar</p>
      <div style="display: flex; flex-direction: column; gap: 15px; max-width: 400px;">
        <button class="btn" onclick="window.startLocalGame(1)">1 BOT (2 jogadores)</button>
        <button class="btn" onclick="window.startLocalGame(2)">2 BOTS (3 jogadores)</button>
        <button class="btn" onclick="window.startLocalGame(3)">3 BOTS (4 jogadores)</button>
        <button class="btn" onclick="window.startLocalGame(4)">4 BOTS (5 jogadores)</button>
        <button class="btn" onclick="window.startLocalGame(5)">5 BOTS (6 jogadores)</button>
        <button class="btn-action" onclick="window.backToHome()" style="margin-top: 20px;">Voltar</button>
      </div>
    </div>

    <div id="multiplayer-options-screen" class="screen">
      <h1 class="title">MODO MULTIPLAYER</h1>
      <p class="subtitle">Escolha como jogar online</p>
      <div style="display: flex; flex-direction: column; gap: 15px; max-width: 400px;">
        <button class="btn" onclick="window.showMultiplayerMenu('create')">CRIAR SALA</button>
        <button class="btn" onclick="window.showMultiplayerMenu('join')">ENTRAR EM SALA</button>
        <button class="btn-action" onclick="window.backToHome()" style="margin-top: 20px;">Voltar</button>
      </div>
    </div>

    <div id="multiplayer-menu" class="screen">
      <h1 class="title" id="multiplayer-title">CRIAR SALA</h1>
      <div style="display: flex; flex-direction: column; gap: 15px; max-width: 400px; width: 100%;">
        <input type="text" id="player-name-input" placeholder="Seu nome" style="padding: 15px; font-size: 1rem; border-radius: 8px; border: 2px solid #4ade80;">

        <div id="create-room-section" style="display: none;">
          <label style="display: block; margin-bottom: 10px; font-size: 0.9rem;">Quantos bots adicionar? (opcional)</label>
          <select id="bot-count-select" style="padding: 15px; font-size: 1rem; border-radius: 8px; border: 2px solid #4ade80; background: rgba(0,0,0,0.3); color: white;">
            <option value="0">Sem bots</option>
            <option value="1">1 Bot</option>
            <option value="2">2 Bots</option>
            <option value="3">3 Bots</option>
            <option value="4">4 Bots</option>
            <option value="5">5 Bots</option>
          </select>
          <button class="btn" onclick="window.createRoom()" style="margin-top: 15px;">CRIAR SALA</button>
        </div>

        <div id="join-room-section" style="display: none;">
          <div style="display: flex; gap: 10px;">
            <input type="text" id="room-code-input" placeholder="Código da sala" style="padding: 15px; font-size: 1rem; border-radius: 8px; border: 2px solid #4ade80; flex: 1;" maxlength="6">
            <button class="btn" onclick="window.joinRoom()">ENTRAR</button>
          </div>
        </div>

        <button class="btn-action" onclick="window.backToMultiplayerOptions()" style="margin-top: 20px;">Voltar</button>
      </div>
    </div>

    <div id="lobby-screen" class="screen">
      <h1 class="title">SALA DE ESPERA</h1>
      <div style="background: rgba(255,255,255,0.1); padding: 20px; border-radius: 12px; margin-bottom: 20px;">
        <h2 style="margin-bottom: 10px;">Código da Sala: <span id="room-code-display" style="color: #4ade80; font-size: 2rem;"></span></h2>
        <p style="margin-bottom: 15px;">Compartilhe este código com seus amigos!</p>
        <div style="background: rgba(74, 222, 128, 0.1); padding: 15px; border-radius: 8px; border: 2px solid #4ade80;">
          <p style="margin: 0 0 10px 0; font-size: 0.9rem; font-weight: bold;">Link Direto da Sala:</p>
          <div style="display: flex; gap: 10px; align-items: center;">
            <input type="text" id="room-link-input" readonly style="flex: 1; padding: 10px; font-size: 0.9rem; border-radius: 6px; border: 1px solid #4ade80; background: rgba(0,0,0,0.5); color: white;">
            <button class="btn" onclick="window.copyRoomLink()" style="padding: 10px 20px; white-space: nowrap;">COPIAR LINK</button>
          </div>
        </div>
      </div>

      <div style="background: rgba(255,255,255,0.1); padding: 20px; border-radius: 12px; margin-bottom: 20px; min-height: 200px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
          <h3>Jogadores na sala:</h3>
          <button class="btn" onclick="window.refreshLobby()" style="padding: 8px 15px; font-size: 0.9rem;">🔄 ATUALIZAR</button>
        </div>
        <div id="lobby-players-list"></div>
      </div>

      <p id="lobby-status" style="margin-bottom: 15px; font-size: 1.1rem;"></p>

      <div id="bioma-selection-lobby" style="display: none; margin-bottom: 20px;">
        <h3 style="margin-bottom: 15px;">Escolha seu bioma:</h3>
        <div class="bioma-grid" id="bioma-grid-lobby"></div>
      </div>

      <button class="btn" id="ready-btn" onclick="window.setReady()" style="display: none;">ESTOU PRONTO!</button>
      <button class="btn" id="start-game-btn" onclick="window.startMultiplayerGame()" style="display: none; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);">🎮 INICIAR PARTIDA</button>
    </div>

    <div id="bioma-screen" class="screen">
      <h1 class="title">ESCOLHA SEU BIOMA</h1>
      <div class="bioma-grid" id="bioma-grid"></div>
    </div>

    <div id="game-screen" class="screen">
      <div class="game-header">
        <div class="game-info">
          <strong>Seu Bioma:</strong> <span id="player-bioma-name"></span>
        </div>
        <div class="game-info">
          <strong>Turno:</strong> <span id="current-turn"></span>
        </div>
        <div class="game-info">
          <strong>Cartas no baralho:</strong> <span id="deck-count"></span>
        </div>
      </div>

      <div class="game-area">
        <div class="opponents-area" id="opponents-area"></div>

        <div class="center-area">
          <div class="deck-pile">
            <div class="card card-back" id="draw-pile">
              <div style="font-size: 1.5rem;">🌿</div>
              <div style="font-size: 0.8rem; margin-top: 5px;">COMPRAR</div>
            </div>
          </div>
        </div>

        <div class="player-area" id="player-area">
          <div class="player-sections">
            <div class="player-section bioma-section" id="bioma-drop-zone">
              <h3>🌳 Bioma (<span id="player-bioma-count">0</span>/8)</h3>
              <div class="player-cards" id="player-bioma-cards"></div>
            </div>

            <div class="player-section hand-section">
              <h3>🎴 Mão (<span id="player-hand-count">0</span>)</h3>
              <div class="hand-cards" id="player-hand"></div>
              <div class="action-buttons">
                <button class="btn-action" onclick="window.drawCard()" id="btn-draw">
                  Comprar Carta (<span id="deck-count">0</span>)
                </button>
                <button class="btn-action" onclick="window.stealCard()" id="btn-steal">Roubar Carta</button>
              </div>
            </div>

            <div class="player-section active-cards-section">
              <h3>⚠️ Cartas Ativas</h3>
              <div class="active-cards" id="active-azar-cards"></div>
              <div style="font-size: 0.7rem; opacity: 0.6; margin-top: 10px; text-align: center;">Cartas de Azar ativas em você</div>
            </div>

            <div class="player-section" style="grid-column: 1 / -1;">
              <h3>📜 Registro de Ações</h3>
              <div id="action-log" style="background: rgba(0,0,0,0.3); border-radius: 8px; padding: 15px; max-height: 150px; overflow-y: auto; font-size: 0.85rem; line-height: 1.6;">
                <div style="opacity: 0.5; text-align: center;">Aguardando ações...</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div id="modal" class="modal">
      <div class="modal-content" id="modal-content"></div>
    </div>

    <div id="victory-screen" class="victory-screen">
      <div class="victory-content">
        <div class="victory-title">🎉 VITÓRIA! 🎉</div>
        <div class="victory-message" id="victory-message"></div>
        <button class="btn" onclick="location.reload()">JOGAR NOVAMENTE</button>
      </div>
    </div>

    <div id="card-info-popup" style="display: none; position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: rgba(0, 0, 0, 0.95); border: 3px solid #4ade80; border-radius: 16px; padding: 30px; z-index: 10000; max-width: 500px; box-shadow: 0 0 30px rgba(0,0,0,0.8);">
      <div style="position: relative;">
        <button onclick="window.closeCardInfoPopup()" style="position: absolute; top: -10px; right: -10px; background: #dc2626; color: white; border: none; border-radius: 50%; width: 30px; height: 30px; cursor: pointer; font-size: 18px; font-weight: bold;">×</button>
        <div id="card-info-content"></div>
      </div>
    </div>

    <div id="popup-overlay" onclick="window.closeCardInfoPopup()" style="display: none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.7); z-index: 9999;"></div>
  `

  setupGlobalFunctions()
  checkRoomCodeInURL()
}

function setupGlobalFunctions() {
  window.startLocalGame = startLocalGame
  window.showBotSelection = showBotSelection
  window.showMultiplayerOptions = showMultiplayerOptions
  window.showMultiplayerMenu = showMultiplayerMenu
  window.createRoom = createRoom
  window.joinRoom = joinRoom
  window.setReady = setReady
  window.refreshLobby = refreshLobby
  window.backToHome = backToHome
  window.backToMultiplayerOptions = backToMultiplayerOptions
  window.selectBioma = selectBioma
  window.selectBiomaLobby = selectBiomaLobby
  window.drawCard = drawCard
  window.stealCard = stealCard
  window.shuffleHand = shuffleHand
  window.closeModal = closeModal
  window.updateUI = updateUI
  window.useCardOnSelf = useCardOnSelf
  window.useCardOnOpponent = useCardOnOpponent
  window.showCardInfo = showCardInfo
  window.closeCardInfoPopup = closeCardInfoPopup
  window.copyRoomLink = copyRoomLink
  window.startMultiplayerGame = startMultiplayerGame
}

function showCardInfo(card, event) {
  if (event) {
    event.preventDefault()
    event.stopPropagation()
  }

  const cardDescriptions = {
    'sorte': {
      'Piedade': {
        title: '⭐ SORTE: Piedade',
        description: 'Peça 1 carta do seu bioma de cada jogador adversário.',
        howToUse: 'Clique na carta e use em si mesmo. Todos os adversários devem dar 1 carta do seu bioma (se tiverem).',
        tip: '💡 Ótima para acelerar seu bioma!'
      },
      'Devolve': {
        title: '⭐ SORTE: Devolve',
        description: 'Todos os jogadores devem devolver 1 carta do bioma para a mão.',
        howToUse: 'Clique na carta e use em si mesmo. Todos (incluindo você) devolvem 1 carta do bioma para a mão.',
        tip: '💡 Use para atrapalhar adversários que estão perto da vitória!'
      },
      'Pulo +1': {
        title: '⭐ SORTE: Pulo +1',
        description: 'Bloqueie um jogador até ele te dar uma carta do seu bioma.',
        howToUse: 'Clique na carta e escolha um adversário. Ele fica bloqueado e precisa dar 1 carta do seu bioma para você.',
        tip: '💡 Bloqueie quem está liderando!'
      },
      '+2': {
        title: '⭐ SORTE: +2',
        description: 'Compre/roube 2 cartas (ou 1 de cada).',
        howToUse: 'Clique na carta e escolha: comprar 2, roubar 2, ou fazer 1 de cada (misto).',
        tip: '💡 Ideal quando o baralho tem boas cartas!'
      }
    },
    'azar': {
      'Devolve': {
        title: '💀 AZAR: Devolve',
        description: 'A próxima carta que você tentar adicionar ao bioma será devolvida ao baralho.',
        howToUse: 'Esta carta fica ATIVA automaticamente quando comprada/roubada. Não pode ser usada manualmente.',
        tip: '⚠️ Sua próxima tentativa de adicionar carta ao bioma falhará! A carta volta ao topo do baralho.',
        warning: '🛡️ Cartas já no bioma estão seguras!'
      },
      'Pulo': {
        title: '💀 AZAR: Pulo',
        description: 'Você perde o próximo turno.',
        howToUse: 'Esta carta ativa automaticamente quando comprada/roubada. Você pulará seu próximo turno.',
        tip: '⚠️ Evite comprar/roubar cartas no final do jogo!'
      },
      'Piedade': {
        title: '💀 AZAR: Piedade',
        description: 'Você deve dar 1 carta de cada tipo aos outros jogadores.',
        howToUse: 'Esta carta ativa automaticamente. Você distribui cartas da sua mão para todos os adversários.',
        tip: '⚠️ Pode virar o jogo contra você!'
      }
    },
    'fauna': {
      title: '🦋 FAUNA (Coringa)',
      description: 'Substitui qualquer animal do seu bioma.',
      howToUse: 'Clique na carta Fauna para adicioná-la ao seu bioma como se fosse um animal do seu bioma.',
      tip: '💡 Muito útil quando faltam poucas cartas para completar o bioma!'
    }
  }

  let cardInfo
  if (card.type === 'fauna') {
    cardInfo = cardDescriptions.fauna
  } else if (card.type === 'sorte' || card.type === 'azar') {
    cardInfo = cardDescriptions[card.type]?.[card.name]
  }

  if (!cardInfo) return

  const popup = document.getElementById('card-info-popup')
  const overlay = document.getElementById('popup-overlay')
  const content = document.getElementById('card-info-content')

  let borderColor = '#4ade80'
  if (card.type === 'azar') borderColor = '#dc2626'
  if (card.type === 'sorte') borderColor = '#fbbf24'

  popup.style.borderColor = borderColor

  content.innerHTML = `
    <div style="text-align: center; margin-bottom: 20px;">
      <div style="font-size: 3rem; margin-bottom: 10px;">${card.icon}</div>
      <h2 style="color: ${borderColor}; margin: 0; font-size: 1.5rem;">${cardInfo.title}</h2>
    </div>
    <div style="background: rgba(255,255,255,0.1); padding: 15px; border-radius: 8px; margin-bottom: 15px;">
      <p style="margin: 0; font-size: 1rem; line-height: 1.5;">${cardInfo.description}</p>
    </div>
    <div style="background: rgba(255,255,255,0.05); padding: 15px; border-radius: 8px; margin-bottom: 15px;">
      <h3 style="color: #4ade80; margin: 0 0 10px 0; font-size: 1rem;">📖 Como Usar:</h3>
      <p style="margin: 0; font-size: 0.9rem; line-height: 1.4;">${cardInfo.howToUse}</p>
    </div>
    ${cardInfo.tip ? `
      <div style="background: rgba(74, 222, 128, 0.1); padding: 15px; border-radius: 8px; border-left: 4px solid #4ade80;">
        <p style="margin: 0; font-size: 0.9rem; line-height: 1.4;">${cardInfo.tip}</p>
      </div>
    ` : ''}
    ${cardInfo.warning ? `
      <div style="background: rgba(220, 38, 38, 0.1); padding: 15px; border-radius: 8px; border-left: 4px solid #dc2626; margin-top: 10px;">
        <p style="margin: 0; font-size: 0.9rem; line-height: 1.4;">${cardInfo.warning}</p>
      </div>
    ` : ''}
  `

  overlay.style.display = 'block'
  popup.style.display = 'block'
}

function closeCardInfoPopup() {
  document.getElementById('card-info-popup').style.display = 'none'
  document.getElementById('popup-overlay').style.display = 'none'
}

function showBotSelection() {
  document.getElementById('home-screen').classList.remove('active')
  document.getElementById('bot-selection-screen').classList.add('active')
}

function showMultiplayerOptions() {
  document.getElementById('home-screen').classList.remove('active')
  document.getElementById('multiplayer-options-screen').classList.add('active')
}

function backToMultiplayerOptions() {
  document.getElementById('multiplayer-menu').classList.remove('active')
  document.getElementById('multiplayer-options-screen').classList.add('active')
}

function startLocalGame(numBots = 2) {
  gameManager = new GameManager(false)
  localGameState.numBots = numBots
  document.getElementById('bot-selection-screen').classList.remove('active')
  document.getElementById('bioma-screen').classList.add('active')

  const grid = document.getElementById('bioma-grid')
  grid.innerHTML = BIOMAS.map(bioma => `
    <div class="bioma-card" onclick="window.selectBioma('${bioma.id}', false)">
      <div class="bioma-icon">${bioma.icon}</div>
      <div class="bioma-name">${bioma.name}</div>
    </div>
  `).join('')
}

function showMultiplayerMenu(mode) {
  document.getElementById('multiplayer-options-screen').classList.remove('active')
  document.getElementById('multiplayer-menu').classList.add('active')

  if (mode === 'create') {
    document.getElementById('multiplayer-title').textContent = 'CRIAR SALA'
    document.getElementById('create-room-section').style.display = 'block'
    document.getElementById('join-room-section').style.display = 'none'
  } else {
    document.getElementById('multiplayer-title').textContent = 'ENTRAR EM SALA'
    document.getElementById('create-room-section').style.display = 'none'
    document.getElementById('join-room-section').style.display = 'block'
  }
}

async function createRoom() {
  const playerName = document.getElementById('player-name-input').value.trim()
  if (!playerName) {
    showMessage('Por favor, digite seu nome!')
    return
  }

  try {
    gameManager = new GameManager(true)
    const room = await gameManager.multiplayer.createRoom(playerName)

    document.getElementById('multiplayer-menu').classList.remove('active')
    document.getElementById('lobby-screen').classList.add('active')
    document.getElementById('room-code-display').textContent = room.code

    const roomLink = `${window.location.origin}${window.location.pathname}?sala=${room.code}`
    document.getElementById('room-link-input').value = roomLink

    document.getElementById('lobby-status').textContent = 'Aguardando jogadores... (mínimo 2)'
    document.getElementById('bioma-selection-lobby').style.display = 'block'

    const grid = document.getElementById('bioma-grid-lobby')
    grid.innerHTML = BIOMAS.map(bioma => `
      <div class="bioma-card" onclick="window.selectBiomaLobby('${bioma.id}')">
        <div class="bioma-icon">${bioma.icon}</div>
        <div class="bioma-name">${bioma.name}</div>
      </div>
    `).join('')

    await gameManager.multiplayer.loadPlayers()
    updateUI()
  } catch (error) {
    showMessage(`Erro: ${error.message}`)
  }
}

async function joinRoom() {
  const playerName = document.getElementById('player-name-input').value.trim()
  const roomCode = document.getElementById('room-code-input').value.trim()

  if (!playerName || !roomCode) {
    showMessage('Por favor, preencha nome e código da sala!')
    return
  }

  try {
    gameManager = new GameManager(true)
    const room = await gameManager.multiplayer.joinRoom(roomCode, playerName)

    document.getElementById('multiplayer-menu').classList.remove('active')
    document.getElementById('lobby-screen').classList.add('active')
    document.getElementById('room-code-display').textContent = room.code
    document.getElementById('lobby-status').textContent = 'Escolha seu bioma'
    document.getElementById('bioma-selection-lobby').style.display = 'block'

    const grid = document.getElementById('bioma-grid-lobby')
    grid.innerHTML = BIOMAS.map(bioma => `
      <div class="bioma-card" onclick="window.selectBiomaLobby('${bioma.id}')">
        <div class="bioma-icon">${bioma.icon}</div>
        <div class="bioma-name">${bioma.name}</div>
      </div>
    `).join('')

    await gameManager.multiplayer.loadPlayers()
    updateUI()
  } catch (error) {
    showMessage(`Erro: ${error.message}`)
  }
}

async function selectBiomaLobby(biomaId) {
  const bioma = BIOMAS.find(b => b.id === biomaId)
  try {
    await gameManager.multiplayer.addPlayer(bioma)
    document.getElementById('bioma-selection-lobby').style.display = 'none'
    document.getElementById('ready-btn').style.display = 'block'
    document.getElementById('lobby-status').textContent = 'Clique em "ESTOU PRONTO" quando quiser começar'
    showMessage(`Você escolheu ${bioma.name}!`)
    updateUI()
  } catch (error) {
    showMessage(`Erro: ${error.message}`)
  }
}

async function setReady() {
  try {
    await gameManager.multiplayer.setReady()
    document.getElementById('ready-btn').disabled = true
    document.getElementById('lobby-status').textContent = 'Aguardando outros jogadores...'
    showMessage('Você está pronto!')
    updateUI()
  } catch (error) {
    showMessage(`Erro: ${error.message}`)
  }
}

async function startMultiplayerGame() {
  try {
    await gameManager.multiplayer.startGame()
    showMessage('Iniciando partida...')
  } catch (error) {
    showMessage(`Erro: ${error.message}`)
  }
}

async function refreshLobby() {
  if (!gameManager || !gameManager.multiplayer) return
  try {
    await gameManager.multiplayer.loadPlayers()
    showMessage('Sala atualizada!')
    updateUI()
  } catch (error) {
    showMessage(`Erro ao atualizar: ${error.message}`)
  }
}

function copyRoomLink() {
  const linkInput = document.getElementById('room-link-input')
  linkInput.select()
  linkInput.setSelectionRange(0, 99999)

  navigator.clipboard.writeText(linkInput.value).then(() => {
    showMessage('Link copiado! Compartilhe com seus amigos!')
  }).catch(() => {
    showMessage('Link copiado para área de transferência!')
  })
}

function backToHome() {
  if (gameManager && gameManager.multiplayer) {
    gameManager.multiplayer.cleanup()
  }
  location.reload()
}

function selectBioma(biomaId, isMultiplayer = false) {
  const bioma = BIOMAS.find(b => b.id === biomaId)
  localGameState.selectedBioma = bioma
  startGame()
}

function startGame() {
  document.getElementById('bioma-screen').classList.remove('active')
  document.getElementById('lobby-screen').classList.remove('active')
  document.getElementById('game-screen').classList.add('active')

  if (gameManager && gameManager.isMultiplayer) {
    const intervalId = setInterval(async () => {
      const state = await gameManager.multiplayer.getCurrentState()
      if (state.room.status === 'playing') {
        clearInterval(intervalId)
        await gameManager.syncMultiplayerState(state)
        updateUI()
      }
    }, 1000)
  } else {
    localGameState.players = [
      {
        id: 'player',
        name: 'Você',
        bioma: localGameState.selectedBioma,
        biomaCards: [],
        hand: [],
        isHuman: true,
        activeAzarCards: [],
        activeSorteCards: []
      }
    ]

    const numBots = localGameState.numBots || 2
    const availableBiomas = BIOMAS.filter(b => b.id !== localGameState.selectedBioma.id)
    for (let i = 0; i < numBots; i++) {
      const botBioma = availableBiomas[i]
      localGameState.players.push({
        id: `bot${i + 1}`,
        name: `Bot ${i + 1}`,
        bioma: botBioma,
        biomaCards: [],
        hand: [],
        isHuman: false,
        activeAzarCards: [],
        activeSorteCards: []
      })
    }

    const playerBiomas = localGameState.players.map(p => p.bioma.id)
    localGameState.deck = createDeckForPlayers(playerBiomas)

    localGameState.players.forEach(player => {
      for (let i = 0; i < 3; i++) {
        if (localGameState.deck.length > 0) {
          player.hand.push(localGameState.deck.pop())
        }
      }
    })

    localGameState.currentPlayerIndex = 0
    localGameState.actionTaken = false

    updateUI()
  }
}

function getGameState() {
  return gameManager && gameManager.isMultiplayer ? gameManager.gameState : localGameState
}

function updateUI() {
  const state = getGameState()

  if (!state.players || state.players.length === 0) return

  const player = state.players.find(p => p.isHuman) || state.players[0]
  const currentPlayer = state.players[state.currentPlayerIndex]

  if (!player || !currentPlayer) return

  document.getElementById('player-bioma-name').textContent = `${player.bioma.name} ${player.bioma.icon}`
  document.getElementById('current-turn').textContent = currentPlayer.name
  document.getElementById('deck-count').textContent = state.deck.length
  document.getElementById('player-bioma-count').textContent = player.biomaCards.length
  document.getElementById('player-hand-count').textContent = player.hand.length

  const biomaCardsEl = document.getElementById('player-bioma-cards')
  biomaCardsEl.innerHTML = player.biomaCards.map((card, index) =>
    createCardHTML(card, false, `player-bioma-${index}`)
  ).join('')

  const handEl = document.getElementById('player-hand')
  handEl.innerHTML = player.hand.map((card, index) =>
    createCardHTML(card, true, `player-hand-${index}`, null, index)
  ).join('')

  player.hand.forEach((card, index) => {
    const cardEl = document.getElementById(`player-hand-${index}`)
    if (cardEl) {
      cardEl.onclick = () => handleCardClick(card, index)
    }
  })

  setupDragAndDrop()

  const activeAzarEl = document.getElementById('active-azar-cards')

  if (!player.activeAzarCards) player.activeAzarCards = []
  if (!player.activeSorteCards) player.activeSorteCards = []

  const allActiveCards = [
    ...player.activeAzarCards,
    ...player.activeSorteCards
  ]

  if (allActiveCards.length > 0) {
    activeAzarEl.innerHTML = allActiveCards.map((card, index) =>
      createCardHTML(card, false, `active-card-${index}`)
    ).join('')
  } else {
    activeAzarEl.innerHTML = '<div style="text-align: center; opacity: 0.5; padding: 20px;">Nenhuma carta ativa</div>'
  }

  const opponentsEl = document.getElementById('opponents-area')
  opponentsEl.innerHTML = state.players.filter(p => !p.isHuman).map((opponent, idx) => {
    const opponentActiveCards = [
      ...(opponent.activeAzarCards || []),
      ...(opponent.activeSorteCards || [])
    ]

    return `
      <div class="opponent-info ${state.players[state.currentPlayerIndex] === opponent ? 'active-turn' : ''}">
        <div><strong>${opponent.name}</strong></div>
        <div>${opponent.bioma.icon} ${opponent.bioma.name}</div>
        <div>Bioma: ${opponent.biomaCards.length}/8</div>
        <div>Mão: ${opponent.hand.length}</div>
        ${opponentActiveCards.length > 0 ? `
          <div style="margin-top: 8px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.2);">
            <div style="font-size: 0.7rem; opacity: 0.8; margin-bottom: 5px;">⚠️ Cartas Ativas:</div>
            <div class="opponent-active-cards">
              ${opponentActiveCards.map((card, cardIdx) =>
                createCardHTML(card, false, `opp-${idx}-card-${cardIdx}`)
              ).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `
  }).join('')

  const lobbyPlayersList = document.getElementById('lobby-players-list')
  if (lobbyPlayersList && gameManager && gameManager.isMultiplayer) {
    lobbyPlayersList.innerHTML = state.players.map(p => `
      <div style="padding: 10px; margin: 5px 0; background: rgba(255,255,255,0.05); border-radius: 8px; display: flex; justify-content: space-between; align-items: center;">
        <span><strong>${p.name}</strong> - ${p.bioma.icon} ${p.bioma.name}</span>
        <span style="color: ${p.isReady ? '#4ade80' : '#fbbf24'};">${p.isReady ? '✓ Pronto' : 'Aguardando...'}</span>
      </div>
    `).join('')

    const allReady = state.players.length >= 2 && state.players.every(p => p.isReady)
    const isHost = gameManager.multiplayer.isHost

    console.log('Debug - Players:', state.players.length, 'All ready:', allReady, 'Is host:', isHost)

    const startGameBtn = document.getElementById('start-game-btn')
    if (startGameBtn) {
      if (allReady && isHost) {
        console.log('Mostrando botão INICIAR PARTIDA')
        startGameBtn.style.display = 'block'
      } else {
        console.log('Escondendo botão - allReady:', allReady, 'isHost:', isHost)
        startGameBtn.style.display = 'none'
      }
    }
  }

  const isPlayerTurn = currentPlayer && currentPlayer.isHuman
  const deckEmpty = state.deck.length === 0

  document.getElementById('btn-draw').disabled = !isPlayerTurn || state.actionTaken || deckEmpty
  document.getElementById('btn-steal').disabled = !isPlayerTurn || state.actionTaken

  const playerAreaEl = document.getElementById('player-area')
  if (playerAreaEl) {
    if (isPlayerTurn) {
      playerAreaEl.style.background = 'rgba(74, 222, 128, 0.1)'
      playerAreaEl.style.border = '2px solid rgba(74, 222, 128, 0.5)'
    } else {
      playerAreaEl.style.background = 'rgba(128, 128, 128, 0.1)'
      playerAreaEl.style.border = '2px solid rgba(128, 128, 128, 0.3)'
    }
  }

  updateActionLog()

  if (!isPlayerTurn && !state.waitingForAction && !gameManager?.isMultiplayer) {
    setTimeout(botTurn, 1500)
  }
}

function createCardHTML(card, clickable, id, onClick, cardIndex) {
  const classes = ['card']
  if (card.type === 'sorte') classes.push('special-sorte')
  if (card.type === 'azar') classes.push('special-azar')
  if (card.type === 'fauna') classes.push('fauna')
  if (clickable) classes.push('draggable')

  const draggableAttr = clickable ? `draggable="true" data-card-index="${cardIndex}" data-card-type="${card.type}" data-card-name="${card.name}"` : ''

  const canShowInfo = card.type === 'sorte' || card.type === 'azar' || card.type === 'fauna'
  const cardData = canShowInfo ? `data-card-info='${JSON.stringify(card).replace(/'/g, "&apos;")}'` : ''

  return `
    <div class="${classes.join(' ')}" id="${id}" ${draggableAttr} ${cardData}>
      <div class="card-icon">${card.icon}</div>
      <div class="card-name">${card.name}</div>
      ${card.biomaName ? `<div class="card-type">${card.biomaName}</div>` : ''}
    </div>
  `
}

function setupDragAndDrop() {
  const state = getGameState()
  if (!state.players[state.currentPlayerIndex]?.isHuman) return

  const cards = document.querySelectorAll('.hand-cards .card.draggable')
  cards.forEach(card => {
    card.addEventListener('dragstart', handleDragStart)
    card.addEventListener('dragend', handleDragEnd)
    card.addEventListener('contextmenu', handleCardRightClick)
  })

  const activeCards = document.querySelectorAll('.active-cards .card')
  activeCards.forEach(card => {
    card.addEventListener('contextmenu', handleCardRightClick)
  })

  const biomaZone = document.getElementById('bioma-drop-zone')
  if (biomaZone) {
    biomaZone.addEventListener('dragover', handleDragOver)
    biomaZone.addEventListener('dragleave', handleDragLeave)
    biomaZone.addEventListener('drop', handleDropOnBioma)
  }

  const opponents = document.querySelectorAll('.opponent-info')
  opponents.forEach((opponent, idx) => {
    opponent.setAttribute('data-opponent-index', idx)
    opponent.addEventListener('dragover', handleDragOver)
    opponent.addEventListener('dragleave', handleDragLeave)
    opponent.addEventListener('drop', handleDropOnOpponent)
  })
}

function handleCardRightClick(e) {
  e.preventDefault()
  const cardInfoStr = e.currentTarget.dataset.cardInfo
  if (cardInfoStr) {
    try {
      const card = JSON.parse(cardInfoStr)
      showCardInfo(card, e)
    } catch (err) {
      console.error('Erro ao parsear card info:', err)
    }
  }
}

let draggedCardIndex = null
let draggedCardType = null
let isDragging = false

function handleDragStart(e) {
  const state = getGameState()
  if (!state.players[state.currentPlayerIndex]?.isHuman || state.actionTaken) {
    e.preventDefault()
    return
  }

  isDragging = true
  draggedCardIndex = parseInt(e.target.dataset.cardIndex)
  draggedCardType = e.target.dataset.cardType
  e.target.classList.add('dragging')
  e.dataTransfer.effectAllowed = 'move'
}

function handleDragEnd(e) {
  e.target.classList.remove('dragging')
  document.querySelectorAll('.drop-zone-active').forEach(el => {
    el.classList.remove('drop-zone-active')
  })

  setTimeout(() => {
    isDragging = false
  }, 100)
}

function handleDragOver(e) {
  e.preventDefault()
  e.currentTarget.classList.add('drop-zone-active')
  e.dataTransfer.dropEffect = 'move'
}

function handleDragLeave(e) {
  e.currentTarget.classList.remove('drop-zone-active')
}

async function handleDropOnBioma(e) {
  e.preventDefault()
  e.currentTarget.classList.remove('drop-zone-active')

  if (draggedCardIndex === null) return

  const state = getGameState()
  const player = state.players.find(p => p.isHuman)
  const card = player.hand[draggedCardIndex]

  if (!card) return

  if (card.type === 'animal' && card.bioma === player.bioma.id) {
    await handleCardClick(card, draggedCardIndex)
  } else if (card.type === 'fauna') {
    await handleCardClick(card, draggedCardIndex)
  } else {
    showMessage('Essa carta não pode ser colocada no bioma!', 'warning')
  }

  draggedCardIndex = null
  draggedCardType = null
}

async function handleDropOnOpponent(e) {
  e.preventDefault()
  e.currentTarget.classList.remove('drop-zone-active')

  if (draggedCardIndex === null) return

  const state = getGameState()
  const player = state.players.find(p => p.isHuman)
  const card = player.hand[draggedCardIndex]
  const opponents = state.players.filter(p => !p.isHuman)
  const opponentIndex = parseInt(e.currentTarget.dataset.opponentIndex)
  const targetOpponent = opponents[opponentIndex]

  if (!card || !targetOpponent) return

  if (card.type === 'sorte' || card.type === 'azar') {
    player.hand.splice(draggedCardIndex, 1)

    if (card.type === 'sorte') {
      if (!targetOpponent.activeSorteCards) targetOpponent.activeSorteCards = []
      targetOpponent.activeSorteCards.push(card)
      showMessage(`⭐ Você aplicou ${card.name} em ${targetOpponent.name}!`)
    } else {
      if (!targetOpponent.activeAzarCards) targetOpponent.activeAzarCards = []
      targetOpponent.activeAzarCards.push(card)
      showMessage(`⚠️ Você aplicou ${card.name} em ${targetOpponent.name}!`)
    }

    state.actionTaken = true

    if (gameManager?.isMultiplayer) {
      await gameManager.saveMultiplayerState()
      await gameManager.multiplayer.nextTurn()
    } else {
      setTimeout(() => nextTurn(), 1000)
    }

    updateUI()
  } else {
    showMessage('Apenas cartas especiais podem ser usadas em oponentes!', 'warning')
  }

  draggedCardIndex = null
  draggedCardType = null
}

async function handleCardClick(card, index) {
  const state = getGameState()

  if (!state.players[state.currentPlayerIndex]?.isHuman) {
    showMessage('Aguarde sua vez!', 'warning')
    return
  }

  if (state.actionTaken) {
    showMessage('Você já fez uma ação neste turno!', 'warning')
    return
  }

  const player = state.players.find(p => p.isHuman)

  if (card.type === 'animal' && card.bioma === player.bioma.id) {
    const hasAzarDevolve = player.activeAzarCards.some(c => c.name === 'Devolve')

    if (hasAzarDevolve) {
      player.hand.splice(index, 1)
      state.deck.unshift(card)
      const azarIndex = player.activeAzarCards.findIndex(c => c.name === 'Devolve')
      player.activeAzarCards.splice(azarIndex, 1)
      showMessage(`⚠️ Carta de AZAR 'Devolve' ativada! ${card.name} foi devolvida ao baralho`, 'azar')
      addActionLog(`↩️ ${player.name} tentou adicionar ${card.name}, mas foi devolvida pelo AZAR`, 'azar')
    } else {
      player.hand.splice(index, 1)
      player.biomaCards.push(card)
      showMessage(`Você adicionou ${card.name} ao seu bioma!`)
      addActionLog(`🌳 ${player.name} adicionou ${card.name} ao bioma (${player.biomaCards.length}/8)`, 'success')
    }

    checkVictory(player)
    state.actionTaken = true

    if (gameManager?.isMultiplayer) {
      await gameManager.saveMultiplayerState()
      await gameManager.multiplayer.nextTurn()
    } else {
      setTimeout(() => nextTurn(), 800)
    }

    updateUI()
  } else if (card.type === 'fauna') {
    const hasAzarDevolve = player.activeAzarCards.some(c => c.name === 'Devolve')

    if (hasAzarDevolve) {
      player.hand.splice(index, 1)
      state.deck.unshift(card)
      const azarIndex = player.activeAzarCards.findIndex(c => c.name === 'Devolve')
      player.activeAzarCards.splice(azarIndex, 1)
      showMessage(`⚠️ Carta de AZAR 'Devolve' ativada! Fauna foi devolvida ao baralho`, 'azar')
      addActionLog(`↩️ ${player.name} tentou usar Fauna, mas foi devolvida pelo AZAR`, 'azar')
    } else {
      player.hand.splice(index, 1)
      player.biomaCards.push(card)
      showMessage(`Você usou a carta Fauna como coringa!`)
      addActionLog(`🦋 ${player.name} usou Fauna como coringa (${player.biomaCards.length}/8)`, 'success')
    }

    checkVictory(player)
    state.actionTaken = true

    if (gameManager?.isMultiplayer) {
      await gameManager.saveMultiplayerState()
      await gameManager.multiplayer.nextTurn()
    } else {
      setTimeout(() => nextTurn(), 800)
    }

    updateUI()
  } else if (card.type === 'azar') {
    showMessage('⚠️ Cartas AZAR não podem ser usadas! Elas ativam quando compradas ou roubadas.', 'azar')
  } else if (card.type === 'sorte') {
    if (card.name === 'Pulo +1') {
      showOpponentSelectionModal(card, index)
    } else {
      player.hand.splice(index, 1)
      await handleSorteCard(card, player, state)
    }
  }
}

async function drawCard() {
  if (isDragging) {
    return
  }

  const state = getGameState()

  if (!state.players[state.currentPlayerIndex]?.isHuman) {
    showMessage('Aguarde sua vez!', 'warning')
    return
  }

  if (state.actionTaken) {
    showMessage('Você já fez uma ação neste turno!', 'warning')
    return
  }

  if (state.deck.length === 0) {
    showMessage('O baralho está vazio! Só é possível roubar cartas.', 'warning')
    return
  }

  const player = state.players.find(p => p.isHuman)
  const card = state.deck.pop()

  if (card.type === 'azar') {
    await handleAzarCardDraw(card, player, state)
    addActionLog(`🎴 ${player.name} comprou carta AZAR: ${card.name}`, 'azar')
  } else {
    player.hand.push(card)
    if (card.type === 'animal' && card.bioma === player.bioma.id) {
      showMessage(`✅ Você comprou ${card.name} do seu bioma!`)
      addActionLog(`🎴 ${player.name} comprou ${card.name} (seu bioma)`, 'success')
    } else if (card.type === 'fauna') {
      showMessage(`✨ Você comprou ${card.name} (coringa)!`)
      addActionLog(`🎴 ${player.name} comprou Fauna (coringa)`, 'info')
    } else {
      showMessage(`Você comprou ${card.name}`)
      addActionLog(`🎴 ${player.name} comprou ${card.name}`, 'info')
    }
  }

  state.actionTaken = true

  if (gameManager?.isMultiplayer) {
    await gameManager.saveMultiplayerState()
    await gameManager.multiplayer.nextTurn()
  } else {
    setTimeout(() => nextTurn(), 800)
  }

  updateUI()
}

function stealCard() {
  if (isDragging) {
    return
  }

  const state = getGameState()

  if (!state.players[state.currentPlayerIndex]?.isHuman) {
    showMessage('Aguarde sua vez!', 'warning')
    return
  }

  if (state.actionTaken) {
    showMessage('Você já fez uma ação neste turno!', 'warning')
    return
  }

  const eligibleOpponents = state.players.filter(p => !p.isHuman && p.hand.length > 1)

  if (eligibleOpponents.length === 0) {
    showMessage('Nenhum oponente tem cartas para roubar! (Precisa ter mais de 1 carta)')
    return
  }

  stealMultipleCards(state.players.find(p => p.isHuman), state, 1)
}

async function nextTurn() {
  const state = getGameState()
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length
  state.actionTaken = false

  const currentPlayer = state.players[state.currentPlayerIndex]

  for (const player of state.players) {
    if (player.biomaCards.length >= 8) {
      checkVictory(player)
      return
    }
  }

  if (currentPlayer.activeAzarCards && currentPlayer.activeAzarCards.length > 0) {
    const cardsToProcess = currentPlayer.activeAzarCards.filter(c => c.name === 'Piedade')

    if (cardsToProcess.length > 0) {
      const processedCards = []
      for (const azarCard of cardsToProcess) {
        await applyAzarCardEffect(azarCard, currentPlayer, state)
        processedCards.push(azarCard)
      }
      currentPlayer.activeAzarCards = currentPlayer.activeAzarCards.filter(c => !processedCards.includes(c))
      updateUI()
      return
    }
  }

  if (currentPlayer.activeSorteCards && currentPlayer.activeSorteCards.length > 0) {
    const processedCards = []
    for (const sorteCard of currentPlayer.activeSorteCards) {
      await applySorteCardEffect(sorteCard, currentPlayer, state)
      processedCards.push(sorteCard)
    }
    currentPlayer.activeSorteCards = currentPlayer.activeSorteCards.filter(c => !processedCards.includes(c))
    updateUI()
    return
  }

  if (state.skipNextTurn[currentPlayer.id]) {
    delete state.skipNextTurn[currentPlayer.id]
    showMessage(`${currentPlayer.name} perdeu o turno!`)
    setTimeout(nextTurn, 1000)
    return
  }

  if (state.blockedPlayers[currentPlayer.id]) {
    const blockInfo = state.blockedPlayers[currentPlayer.id]
    const blocker = state.players.find(p => p.id === blockInfo.blockedBy)

    const hasRequiredCard = currentPlayer.hand.some(c =>
      c.type === 'animal' && c.bioma === blockInfo.needsBiomaId
    )

    if (hasRequiredCard) {
      const cardToGive = currentPlayer.hand.find(c =>
        c.type === 'animal' && c.bioma === blockInfo.needsBiomaId
      )

      const index = currentPlayer.hand.indexOf(cardToGive)
      currentPlayer.hand.splice(index, 1)
      blocker.hand.push(cardToGive)

      delete state.blockedPlayers[currentPlayer.id]
      showMessage(`${currentPlayer.name} foi bloqueado e entregou ${cardToGive.name} para ${blocker.name}!`)
      setTimeout(nextTurn, 1500)
      updateUI()
      return
    } else {
      showMessage(`${currentPlayer.name} está bloqueado mas ainda não tem carta para entregar`)
    }
  }

  updateUI()
}

async function applyAzarCardEffect(card, player, state) {
  showMessage(`⚠️ Carta AZAR "${card.name}" ativou em ${player.name}!`, 'azar')

  if (!player.activeAzarCards) player.activeAzarCards = []

  if (card.name === 'Pulo') {
    state.skipNextTurn[player.id] = true
    showMessage(`${player.name} perderá este turno!`)
    setTimeout(nextTurn, 1500)
  } else if (card.name === 'Piedade') {
    const opponents = state.players.filter(p => p.id !== player.id)
    let givenCards = 0

    if (player.hand.length === 0) {
      showMessage(`${player.name} não tem cartas para dar!`)
    } else {
      const cardTypes = ['animal', 'fauna', 'sorte']

      for (const type of cardTypes) {
        const cardsOfType = player.hand.filter(c => c.type === type)

        if (cardsOfType.length > 0 && opponents.length > 0) {
          const cardToGive = cardsOfType[0]
          const index = player.hand.indexOf(cardToGive)
          player.hand.splice(index, 1)

          const randomOpponent = opponents[Math.floor(Math.random() * opponents.length)]
          randomOpponent.hand.push(cardToGive)
          givenCards++
        }
      }

      if (givenCards > 0) {
        showMessage(`${player.name} deu ${givenCards} carta(s) aos oponentes!`)
      }
    }
    setTimeout(nextTurn, 1500)
  }

  updateUI()
}

async function applySorteCardEffect(card, player, state) {
  showMessage(`⭐ Carta SORTE "${card.name}" ativou em ${player.name}!`, 'sorte')

  if (card.name === 'Pulo +1') {
    showMessage(`${player.name} ganha um turno extra!`)
  } else if (card.name === '+2') {
    let drawnCards = 0
    for (let i = 0; i < 2 && state.deck.length > 0; i++) {
      const drawnCard = state.deck.pop()
      if (drawnCard.type === 'azar') {
        if (!player.activeAzarCards) player.activeAzarCards = []
        player.activeAzarCards.push(drawnCard)
        showMessage(`${player.name} comprou AZAR: ${drawnCard.name}!`)
      } else {
        player.hand.push(drawnCard)
        drawnCards++
      }
    }
    showMessage(`${player.name} comprou ${drawnCards} carta(s)!`)
    setTimeout(nextTurn, 1500)
  } else if (card.name === 'Devolve') {
    if (state.deck.length > 0) {
      const restoredCard = state.deck.shift()
      player.biomaCards.push(restoredCard)
      showMessage(`${player.name} recuperou carta do baralho para o bioma!`)
    } else {
      showMessage('Baralho vazio, não há carta para recuperar!')
    }
    setTimeout(nextTurn, 1500)
  } else if (card.name === 'Piedade') {
    const opponents = state.players.filter(p => p.id !== player.id)
    let receivedCards = 0

    for (const opponent of opponents) {
      const myBiomaCards = opponent.hand.filter(c =>
        c.type === 'animal' && c.bioma === player.bioma.id
      )

      if (myBiomaCards.length > 0) {
        const cardToTake = myBiomaCards[0]
        const index = opponent.hand.indexOf(cardToTake)
        opponent.hand.splice(index, 1)
        player.hand.push(cardToTake)
        receivedCards++
      }
    }

    if (receivedCards > 0) {
      showMessage(`${player.name} recebeu ${receivedCards} carta(s) do bioma!`)
    } else {
      showMessage(`Ninguém tinha cartas do bioma de ${player.name}!`)
    }
    setTimeout(nextTurn, 1500)
  }

  updateUI()
}

function handleBotAzarCard(card, bot, state) {
  if (card.name === 'Devolve') {
    if (!bot.activeAzarCards) bot.activeAzarCards = []
    bot.activeAzarCards.push(card)
  } else if (card.name === 'Pulo') {
    state.skipNextTurn[bot.id] = true
    showMessage(`${bot.name} perderá o próximo turno!`)
  } else if (card.name === 'Piedade') {
    if (!bot.activeAzarCards) bot.activeAzarCards = []
    bot.activeAzarCards.push(card)
  }
}

function botTurn() {
  const state = getGameState()
  if (state.currentPlayerIndex === 0 || state.waitingForAction) return

  state.waitingForAction = true
  const bot = state.players[state.currentPlayerIndex]

  const biomaCardsInHand = bot.hand.filter(c =>
    (c.type === 'animal' && c.bioma === bot.bioma.id) || c.type === 'fauna'
  )

  const specialCards = bot.hand.filter(c => c.type === 'sorte' && c.name === 'Pulo +1')
  const shouldUseSpecial = specialCards.length > 0 && Math.random() > 0.6

  if (shouldUseSpecial) {
    const specialCard = specialCards[0]
    const index = bot.hand.indexOf(specialCard)
    bot.hand.splice(index, 1)

    const opponents = state.players.filter(p => p.id !== bot.id)
    const targetOpponent = opponents[Math.floor(Math.random() * opponents.length)]

    state.blockedPlayers[targetOpponent.id] = {
      blockedBy: bot.id,
      needsBiomaId: bot.bioma.id
    }
    showMessage(`${bot.name} bloqueou ${targetOpponent.name} com Pulo +1!`)
  } else if (biomaCardsInHand.length > 0 && bot.biomaCards.length < 8) {
    const card = biomaCardsInHand[0]
    const index = bot.hand.indexOf(card)
    const hasAzarDevolve = bot.activeAzarCards.some(c => c.name === 'Devolve')

    if (hasAzarDevolve) {
      bot.hand.splice(index, 1)
      state.deck.unshift(card)
      const azarIndex = bot.activeAzarCards.findIndex(c => c.name === 'Devolve')
      bot.activeAzarCards.splice(azarIndex, 1)
      showMessage(`⚠️ ${bot.name} tentou adicionar carta, mas foi devolvida pelo AZAR 'Devolve'`, 'azar')
      addActionLog(`↩️ ${bot.name} tentou adicionar ${card.name}, mas foi devolvida pelo AZAR`, 'azar')
    } else {
      bot.hand.splice(index, 1)
      bot.biomaCards.push(card)
      showMessage(`${bot.name} adicionou ${card.name} ao bioma`)
      addActionLog(`🌳 ${bot.name} adicionou ${card.name} ao bioma (${bot.biomaCards.length}/8)`, 'info')
    }

    checkVictory(bot)
  } else {
    const shouldSteal = Math.random() > 0.5
    const otherPlayers = state.players.filter((p, idx) => idx !== state.currentPlayerIndex)

    if (shouldSteal && otherPlayers.length > 0) {
      const eligibleTargets = otherPlayers.filter(p => p.hand.length > 1)

      if (eligibleTargets.length > 0) {
        const targetPlayer = eligibleTargets[Math.floor(Math.random() * eligibleTargets.length)]
        const randomIndex = Math.floor(Math.random() * targetPlayer.hand.length)
        const stolenCard = targetPlayer.hand.splice(randomIndex, 1)[0]

        if (stolenCard.type === 'azar') {
          handleBotAzarCard(stolenCard, bot, state)
          showMessage(`${bot.name} roubou carta de AZAR de ${targetPlayer.name}!`)
          addActionLog(`💥 ${bot.name} roubou carta AZAR de ${targetPlayer.name}!`, 'azar')
        } else {
          bot.hand.push(stolenCard)
          showMessage(`${bot.name} roubou 1 carta de ${targetPlayer.name}`)
          addActionLog(`👊 ${bot.name} roubou 1 carta de ${targetPlayer.name}`, 'info')
        }
      } else if (state.deck.length > 0) {
        const card = state.deck.pop()
        if (card.type === 'azar') {
          handleBotAzarCard(card, bot, state)
          showMessage(`${bot.name} comprou carta de AZAR`)
          addActionLog(`🎴 ${bot.name} comprou carta AZAR: ${card.name}`, 'azar')
        } else {
          bot.hand.push(card)
          showMessage(`${bot.name} comprou 1 carta`)
          addActionLog(`🎴 ${bot.name} comprou 1 carta`, 'info')
        }
      }
    } else if (state.deck.length > 0) {
      const card = state.deck.pop()
      if (card.type === 'azar') {
        handleBotAzarCard(card, bot, state)
        showMessage(`${bot.name} comprou carta de AZAR`)
      } else {
        bot.hand.push(card)
        showMessage(`${bot.name} comprou 1 carta`)
      }
    }
  }

  state.actionTaken = true
  state.waitingForAction = false

  setTimeout(() => {
    nextTurn()
  }, 1500)
}

function checkVictory(player) {
  if (player.biomaCards.length >= 8) {
    setTimeout(() => {
      const victoryScreen = document.getElementById('victory-screen')
      const victoryMessage = document.getElementById('victory-message')

      if (player.isHuman) {
        victoryMessage.textContent = `Você restaurou o equilíbrio do ${player.bioma.name}!`
      } else {
        victoryMessage.textContent = `${player.name} restaurou o equilíbrio do ${player.bioma.name}!`
      }

      victoryScreen.classList.add('active')
    }, 500)
  }
}

function showCardSelection(title, cards, onSelect) {
  const modal = document.getElementById('modal')
  const content = document.getElementById('modal-content')

  content.innerHTML = `
    <h2 class="modal-title">${title}</h2>
    <div class="card-selection-grid" id="card-selection-grid"></div>
    <button class="btn-action" onclick="window.closeModal()">Cancelar</button>
  `

  const grid = content.querySelector('#card-selection-grid')
  grid.innerHTML = cards.map((card, index) => {
    const div = document.createElement('div')
    div.innerHTML = createCardHTML(card, true, `select-${index}`)
    div.querySelector('.card').onclick = () => onSelect(card, index)
    return div.innerHTML
  }).join('')

  modal.classList.add('active')
}

function closeModal() {
  document.getElementById('modal').classList.remove('active')
}

function showOpponentSelectionModal(card, cardIndex) {
  const state = getGameState()
  const modal = document.getElementById('modal')
  const content = document.getElementById('modal-content')
  const opponents = state.players.filter(p => !p.isHuman)

  const isPuloMais1 = card.name === 'Pulo +1'
  const showSelfOption = card.type === 'azar'

  content.innerHTML = `
    <h2 class="modal-title">${isPuloMais1 ? 'Bloquear qual adversário?' : `Usar ${card.name} em qual adversário?`}</h2>
    <div style="display: flex; flex-direction: column; gap: 15px; margin: 20px 0;">
      ${showSelfOption ? `
        <button class="btn-action" onclick="window.useCardOnSelf(${cardIndex})">
          Usar em você mesmo
        </button>
      ` : ''}
      ${opponents.map((opponent, idx) => `
        <button class="btn-action" onclick="window.useCardOnOpponent(${cardIndex}, ${idx})">
          ${opponent.name} - ${opponent.bioma.icon} ${opponent.bioma.name}
        </button>
      `).join('')}
    </div>
    <button class="btn-action" onclick="window.closeModal()" style="background: #666;">Cancelar</button>
  `

  modal.classList.add('active')
}

async function useCardOnSelf(cardIndex) {
  const state = getGameState()
  const player = state.players.find(p => p.isHuman)
  const card = player.hand[cardIndex]

  if (!card) return

  player.hand.splice(cardIndex, 1)
  closeModal()

  if (card.type === 'azar') {
    await handleAzarCard(card, player, state)
  } else if (card.type === 'sorte') {
    await handleSorteCard(card, player, state)
  }
}

async function useCardOnOpponent(cardIndex, opponentIndex) {
  const state = getGameState()
  const player = state.players.find(p => p.isHuman)
  const card = player.hand[cardIndex]
  const opponents = state.players.filter(p => !p.isHuman)
  const targetOpponent = opponents[opponentIndex]

  if (!card || !targetOpponent) return

  player.hand.splice(cardIndex, 1)
  closeModal()

  if (card.type === 'sorte' && card.name === 'Pulo +1') {
    state.blockedPlayers[targetOpponent.id] = {
      blockedBy: player.id,
      needsBiomaId: player.bioma.id
    }
    showMessage(`⭐ ${targetOpponent.name} está bloqueado! Precisa dar carta do ${player.bioma.name}`)
  } else if (card.type === 'azar') {
    if (!targetOpponent.activeAzarCards) targetOpponent.activeAzarCards = []
    targetOpponent.activeAzarCards.push(card)
    showMessage(`⚠️ Você aplicou ${card.name} em ${targetOpponent.name}!`)
  }

  state.actionTaken = true

  if (gameManager?.isMultiplayer) {
    await gameManager.saveMultiplayerState()
    await gameManager.multiplayer.nextTurn()
  } else {
    setTimeout(() => nextTurn(), 1000)
  }

  updateUI()
}

function shuffleHand() {
  const state = getGameState()
  const player = state.players.find(p => p.isHuman)
  if (!player || player.hand.length <= 1) return

  for (let i = player.hand.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [player.hand[i], player.hand[j]] = [player.hand[j], player.hand[i]]
  }

  showMessage('Sua mão foi embaralhada!')
  updateUI()
}

async function handleAzarCardDraw(card, player, state) {
  showMessage(`⚠️ Você comprou carta de AZAR: ${card.name}!`, 'azar')

  if (!player.activeAzarCards) player.activeAzarCards = []

  if (card.name === 'Devolve') {
    player.activeAzarCards.push(card)
    showMessage('⚠️ Carta "Devolve" ficará ativa! Próxima carta do bioma será devolvida', 'azar')
  } else if (card.name === 'Pulo') {
    state.skipNextTurn[player.id] = true
    showMessage('⚠️ Você perderá o próximo turno!', 'azar')
  } else if (card.name === 'Piedade') {
    await executePiedadeAzar(player, state)
  }
}

async function handleAzarCard(card, player, state) {
  showMessage(`⚠️ Você ativou carta de AZAR: ${card.name}`, 'azar')

  if (!player.activeAzarCards) player.activeAzarCards = []

  if (card.name === 'Devolve') {
    player.activeAzarCards.push(card)
    showMessage('⚠️ Carta "Devolve" ativa! Próxima carta do bioma será devolvida', 'azar')
    state.actionTaken = true

    if (gameManager?.isMultiplayer) {
      await gameManager.saveMultiplayerState()
      await gameManager.multiplayer.nextTurn()
    } else {
      setTimeout(() => nextTurn(), 1500)
    }

    updateUI()
  } else if (card.name === 'Pulo') {
    await handlePuloAzar(player, state)
  } else if (card.name === 'Piedade') {
    await handlePiedadeAzar(player, state)
  }
}

async function handlePuloAzar(player, state) {
  state.skipNextTurn[player.id] = true
  showMessage('⚠️ Você perderá o próximo turno!', 'azar')
  state.actionTaken = true

  if (gameManager?.isMultiplayer) {
    await gameManager.saveMultiplayerState()
    await gameManager.multiplayer.nextTurn()
  } else {
    setTimeout(() => nextTurn(), 1500)
  }

  updateUI()
}

async function executePiedadeAzar(player, state) {
  const opponents = state.players.filter(p => p.id !== player.id)
  let givenCards = 0

  if (player.hand.length === 0) {
    showMessage('Você não tem cartas para dar!', 'azar')
    return
  }

  const cardTypes = ['animal', 'fauna', 'sorte']

  for (const type of cardTypes) {
    const cardsOfType = player.hand.filter(c => c.type === type)

    if (cardsOfType.length > 0 && opponents.length > 0) {
      const cardToGive = cardsOfType[0]
      const index = player.hand.indexOf(cardToGive)
      player.hand.splice(index, 1)

      const randomOpponent = opponents[Math.floor(Math.random() * opponents.length)]
      randomOpponent.hand.push(cardToGive)
      givenCards++
    }
  }

  if (givenCards > 0) {
    showMessage(`⚠️ Você deu ${givenCards} carta(s) aos oponentes!`, 'azar')
  } else {
    showMessage('Você não tinha cartas dos tipos necessários!', 'azar')
  }
}

async function handlePiedadeAzar(player, state) {
  await executePiedadeAzar(player, state)
  state.actionTaken = true

  if (gameManager?.isMultiplayer) {
    await gameManager.saveMultiplayerState()
    await gameManager.multiplayer.nextTurn()
  } else {
    setTimeout(() => nextTurn(), 1500)
  }

  updateUI()
}

async function handleSorteCardOnOpponent(card, targetOpponent, player, state) {
  showMessage(`⭐ Você usou ${card.name} em ${targetOpponent.name}!`, 'sorte')

  if (card.name === 'Pulo +1') {
    state.blockedPlayers[targetOpponent.id] = {
      blockedBy: player.id,
      needsBiomaId: player.bioma.id
    }
    showMessage(`${targetOpponent.name} está bloqueado! Precisa dar carta do ${player.bioma.name}`)
  } else if (card.name === 'Piedade') {
    const myBiomaCards = targetOpponent.hand.filter(c =>
      c.type === 'animal' && c.bioma === player.bioma.id
    )
    if (myBiomaCards.length > 0) {
      const card = myBiomaCards[0]
      const index = targetOpponent.hand.indexOf(card)
      targetOpponent.hand.splice(index, 1)
      player.hand.push(card)
      showMessage(`Você recebeu ${card.name} de ${targetOpponent.name}!`)
    } else {
      showMessage(`${targetOpponent.name} não tem cartas do seu bioma!`)
    }
  } else if (card.name === 'Devolve') {
    showMessage('Devolve só funciona em você mesmo!')
  } else if (card.name === '+2') {
    showMessage('+2 só funciona em você mesmo!')
  }

  state.actionTaken = true

  if (gameManager?.isMultiplayer) {
    await gameManager.saveMultiplayerState()
    await gameManager.multiplayer.nextTurn()
  } else {
    setTimeout(() => nextTurn(), 1500)
  }

  updateUI()
}

async function handleSorteCard(card, player, state) {
  showMessage(`⭐ Você ativou carta de SORTE: ${card.name}`, 'sorte')

  if (card.name === 'Piedade') {
    await handlePiedadeSorte(player, state)
  } else if (card.name === 'Devolve') {
    await handleDevolveSorte(player, state)
  } else if (card.name === 'Pulo +1') {
    await handlePuloSorte(player, state)
  } else if (card.name === '+2') {
    await handleMais2Sorte(player, state)
  }
}

async function handlePiedadeSorte(player, state) {
  const opponents = state.players.filter(p => !p.isHuman)
  let receivedCards = 0

  for (const opponent of opponents) {
    const myBiomaCards = opponent.hand.filter(c =>
      c.type === 'animal' && c.bioma === player.bioma.id
    )

    if (myBiomaCards.length > 0) {
      const card = myBiomaCards[0]
      const index = opponent.hand.indexOf(card)
      opponent.hand.splice(index, 1)
      player.hand.push(card)
      receivedCards++
    }
  }

  if (receivedCards > 0) {
    showMessage(`Você recebeu ${receivedCards} carta(s) do seu bioma na mão!`)
  } else {
    showMessage('Nenhum jogador tinha cartas do seu bioma!')
  }

  state.actionTaken = true

  if (gameManager?.isMultiplayer) {
    await gameManager.saveMultiplayerState()
    await gameManager.multiplayer.nextTurn()
  } else {
    setTimeout(() => nextTurn(), 1500)
  }

  updateUI()
}

async function handleDevolveSorte(player, state) {
  const opponents = state.players.filter(p => !p.isHuman)
  let devolvidos = 0

  for (const opponent of opponents) {
    const biomaCardsInHand = opponent.hand.filter(c =>
      c.type === 'animal' && c.bioma === opponent.bioma.id
    )

    if (biomaCardsInHand.length > 0) {
      const card = biomaCardsInHand[0]
      const index = opponent.hand.indexOf(card)
      opponent.hand.splice(index, 1)
      state.deck.unshift(card)
      devolvidos++
    }
  }

  showMessage(`${devolvidos} jogador(es) devolveram cartas!`)
  state.actionTaken = true

  if (gameManager?.isMultiplayer) {
    await gameManager.saveMultiplayerState()
    await gameManager.multiplayer.nextTurn()
  } else {
    setTimeout(() => nextTurn(), 1500)
  }

  updateUI()
}

async function handlePuloSorte(player, state) {
  const opponents = state.players.filter(p => !p.isHuman)

  if (opponents.length === 0) {
    showMessage('Não há oponentes para bloquear!')
    state.actionTaken = true
    if (gameManager?.isMultiplayer) {
      await gameManager.saveMultiplayerState()
      await gameManager.multiplayer.nextTurn()
    } else {
      setTimeout(() => nextTurn(), 800)
    }
    updateUI()
    return
  }

  const modal = document.getElementById('modal')
  const content = document.getElementById('modal-content')

  content.innerHTML = `
    <h2 class="modal-title">Escolha um jogador para bloquear</h2>
    <div class="modal-options">
      ${opponents.map(opponent => `
        <button class="option-btn" onclick="window.executePulo('${opponent.id}')">
          ${opponent.name} - ${opponent.bioma.name}
        </button>
      `).join('')}
    </div>
    <button class="btn-action" onclick="window.closeModal()">Cancelar</button>
  `

  modal.classList.add('active')

  window.executePulo = async (opponentId) => {
    const opponent = state.players.find(p => p.id === opponentId)

    state.blockedPlayers[opponentId] = {
      blockedBy: player.id,
      needsBiomaId: player.bioma.id
    }

    showMessage(`${opponent.name} está bloqueado até dar uma carta do seu bioma!`)
    state.actionTaken = true
    closeModal()

    if (gameManager?.isMultiplayer) {
      await gameManager.saveMultiplayerState()
      await gameManager.multiplayer.nextTurn()
    } else {
      setTimeout(() => nextTurn(), 1500)
    }

    updateUI()
  }
}

async function handleMais2Sorte(player, state) {
  const modal = document.getElementById('modal')
  const content = document.getElementById('modal-content')

  content.innerHTML = `
    <h2 class="modal-title">Escolha sua ação (+2)</h2>
    <div class="modal-options">
      <button class="option-btn" onclick="window.executeMais2('comprar-2')">Comprar 2 cartas</button>
      <button class="option-btn" onclick="window.executeMais2('roubar-2')">Roubar 2 cartas</button>
      <button class="option-btn" onclick="window.executeMais2('misto')">Comprar 1 e Roubar 1</button>
    </div>
    <button class="btn-action" onclick="window.closeModal()">Cancelar</button>
  `

  modal.classList.add('active')

  window.executeMais2 = async (action) => {
    closeModal()

    if (action === 'comprar-2') {
      for (let i = 0; i < 2; i++) {
        if (state.deck.length > 0) {
          const card = state.deck.pop()

          if (card.type === 'azar') {
            player.activeAzarCards.push(card)
            showMessage(`Você comprou carta de AZAR: ${card.name}!`, 'azar')
          } else {
            player.hand.push(card)
          }
        }
      }
      showMessage('Você comprou 2 cartas!')
    } else if (action === 'roubar-2') {
      await stealMultipleCards(player, state, 2)
      return
    } else if (action === 'misto') {
      if (state.deck.length > 0) {
        const card = state.deck.pop()

        if (card.type === 'azar') {
          player.activeAzarCards.push(card)
          showMessage(`Você comprou carta de AZAR: ${card.name}!`, 'azar')
        } else {
          player.hand.push(card)
        }
        showMessage('Você comprou 1 carta!')
      }
      await stealMultipleCards(player, state, 1)
      return
    }

    state.actionTaken = true

    if (gameManager?.isMultiplayer) {
      await gameManager.saveMultiplayerState()
      await gameManager.multiplayer.nextTurn()
    } else {
      setTimeout(() => nextTurn(), 1500)
    }

    updateUI()
  }
}

async function stealMultipleCards(player, state, count) {
  let cardsStolen = 0
  const eligibleOpponents = state.players.filter(p => !p.isHuman && p.hand.length > 1)

  if (eligibleOpponents.length === 0) {
    showMessage('Nenhum oponente tem cartas para roubar!')
    state.actionTaken = true

    if (gameManager?.isMultiplayer) {
      await gameManager.saveMultiplayerState()
      await gameManager.multiplayer.nextTurn()
    } else {
      setTimeout(() => nextTurn(), 800)
    }

    updateUI()
    return
  }

  const stealNext = async () => {
    if (cardsStolen >= count) {
      showMessage(`Você roubou ${cardsStolen} carta(s)!`)
      state.actionTaken = true

      if (gameManager?.isMultiplayer) {
        await gameManager.saveMultiplayerState()
        await gameManager.multiplayer.nextTurn()
      } else {
        setTimeout(() => nextTurn(), 1500)
      }

      updateUI()
      return
    }

    const availableOpponents = state.players.filter(p => !p.isHuman && p.hand.length > 1)

    if (availableOpponents.length === 0) {
      showMessage(`Você roubou ${cardsStolen} carta(s) (não há mais cartas para roubar)!`)
      state.actionTaken = true

      if (gameManager?.isMultiplayer) {
        await gameManager.saveMultiplayerState()
        await gameManager.multiplayer.nextTurn()
      } else {
        setTimeout(() => nextTurn(), 1500)
      }

      updateUI()
      return
    }

    showStealCardSelection(availableOpponents, async (opponent, card) => {
      const index = opponent.hand.indexOf(card)
      opponent.hand.splice(index, 1)

      if (card.type === 'azar') {
        await handleAzarCardDraw(card, player, state)
        showMessage(`Você roubou carta de AZAR: ${card.name}!`, 'azar')
      } else {
        player.hand.push(card)
        if (card.type === 'animal' && card.bioma === player.bioma.id) {
          showMessage(`✅ Você roubou ${card.name} do seu bioma!`)
        } else if (card.type === 'fauna') {
          showMessage(`✨ Você roubou ${card.name} (coringa)!`)
        } else {
          showMessage(`Você roubou ${card.name}`)
        }
      }

      cardsStolen++
      updateUI()

      setTimeout(() => stealNext(), 500)
    })
  }

  await stealNext()
}

function showStealCardSelection(opponents, onSelect) {
  const modal = document.getElementById('modal')
  const content = document.getElementById('modal-content')

  content.innerHTML = `
    <h2 class="modal-title">Escolha de quem roubar</h2>
    <div class="modal-options">
      ${opponents.map(opponent => `
        <button class="option-btn" onclick="window.selectOpponentToSteal('${opponent.id}')">
          ${opponent.name} - ${opponent.bioma.name} (${opponent.hand.length} cartas)
        </button>
      `).join('')}
    </div>
  `

  modal.classList.add('active')

  window.selectOpponentToSteal = (opponentId) => {
    const state = getGameState()
    const opponent = state.players.find(p => p.id === opponentId)

    content.innerHTML = `
      <h2 class="modal-title">Escolha uma carta de ${opponent.name}</h2>
      <div class="card-selection-grid">
        ${opponent.hand.map((card, idx) => `
          <div class="card card-back" onclick="window.selectStolenCard('${opponentId}', ${idx})" style="cursor: pointer;">
            <div class="card-icon">🍃</div>
            <div class="card-name">?</div>
          </div>
        `).join('')}
      </div>
    `

    window.selectStolenCard = (opId, cardIndex) => {
      const opp = state.players.find(p => p.id === opId)
      const card = opp.hand[cardIndex]
      closeModal()
      onSelect(opp, card)
    }
  }
}

initGame()
