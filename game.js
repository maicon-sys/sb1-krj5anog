import { MultiplayerManager } from './multiplayer.js'

export const BIOMAS = [
  { id: 'amazonia', name: 'Amazônia', icon: '🌳', animals: ['Onça-pintada', 'Arara-azul', 'Boto-cor-de-rosa', 'Preguiça', 'Tucano', 'Jacaré', 'Macaco-aranha', 'Anaconda'] },
  { id: 'mata-atlantica', name: 'Mata Atlântica', icon: '🌲', animals: ['Mico-leão-dourado', 'Papagaio', 'Jaguatirica', 'Sagui', 'Tatu', 'Anta', 'Tamanduá', 'Bugio'] },
  { id: 'cerrado', name: 'Cerrado', icon: '🌾', animals: ['Lobo-guará', 'Tamanduá-bandeira', 'Seriema', 'Tatu-canastra', 'Ema', 'Veado-campeiro', 'Cachorro-do-mato', 'Capivara'] },
  { id: 'caatinga', name: 'Caatinga', icon: '🌵', animals: ['Tatu-bola', 'Asa-branca', 'Preá', 'Cachorro-do-mato', 'Jiboia', 'Sagui-de-tufos', 'Veado-catingueiro', 'Mocó'] },
  { id: 'pantanal', name: 'Pantanal', icon: '🦜', animals: ['Tuiuiú', 'Jacaré-do-pantanal', 'Onça-pintada', 'Ariranha', 'Capivara', 'Sucuri', 'Garça', 'Piranha'] },
  { id: 'pampa', name: 'Pampa', icon: '🐴', animals: ['Graxaim', 'Tamanduá', 'Veado-campeiro', 'Gato-do-pampa', 'Capivara', 'Quero-quero', 'Perdiz', 'Ratão-do-banhado'] }
];

const SPECIAL_CARDS_SORTE = [
  { name: 'Piedade', desc: 'Peça 1 carta do seu bioma de cada jogador', type: 'sorte' },
  { name: 'Devolve', desc: 'Todos devolvem 1 carta do bioma da mão', type: 'sorte' },
  { name: 'Pulo +1', desc: 'Bloqueie jogador até ele dar carta do seu bioma', type: 'sorte' },
  { name: '+2', desc: 'Compre/roube 2 cartas (ou 1 de cada)', type: 'sorte' }
];

const SPECIAL_CARDS_AZAR = [
  { name: 'Devolve', desc: 'Ao comprar/roubar, devolva a carta imediatamente', type: 'azar' },
  { name: 'Pulo', desc: 'Perca o próximo turno', type: 'azar' },
  { name: 'Piedade', desc: 'Dê 1 carta de cada tipo aos outros', type: 'azar' }
];

export function createDeck() {
  const deck = [];

  BIOMAS.forEach(bioma => {
    bioma.animals.forEach(animal => {
      deck.push({
        type: 'animal',
        bioma: bioma.id,
        biomaName: bioma.name,
        name: animal,
        icon: bioma.icon
      });
    });
  });

  for (let i = 0; i < 4; i++) {
    deck.push({
      type: 'fauna',
      name: 'Fauna',
      desc: 'Coringa - substitui qualquer animal',
      icon: '🦋'
    });
  }

  for (let i = 0; i < 5; i++) {
    SPECIAL_CARDS_SORTE.forEach(card => {
      deck.push({ ...card, icon: '⭐' });
    });
  }

  for (let i = 0; i < 6; i++) {
    SPECIAL_CARDS_AZAR.forEach(card => {
      deck.push({ ...card, icon: '💀' });
    });
  }

  return shuffleDeck(deck);
}

export function createDeckForPlayers(playerBiomas) {
  const deck = [];
  const numPlayers = playerBiomas.length;

  // Adiciona cartas dos biomas em jogo (8 cartas por bioma)
  playerBiomas.forEach(biomaId => {
    const bioma = BIOMAS.find(b => b.id === biomaId);
    bioma.animals.forEach(animal => {
      deck.push({
        type: 'animal',
        bioma: bioma.id,
        biomaName: bioma.name,
        name: animal,
        icon: bioma.icon
      });
    });
  });

  // Adiciona cartas Fauna (proporcional: 1 por jogador)
  for (let i = 0; i < numPlayers; i++) {
    deck.push({
      type: 'fauna',
      name: 'Fauna',
      desc: 'Coringa - substitui qualquer animal',
      icon: '🦋'
    });
  }

  // Adiciona cartas Sorte (proporcional: 2 de cada tipo por jogador)
  const sorteMultiplier = numPlayers * 2;
  for (let i = 0; i < sorteMultiplier; i++) {
    SPECIAL_CARDS_SORTE.forEach(card => {
      deck.push({ ...card, icon: '⭐' });
    });
  }

  // Adiciona cartas Azar (proporcional: 2 de cada tipo por jogador)
  const azarMultiplier = numPlayers * 2;
  for (let i = 0; i < azarMultiplier; i++) {
    SPECIAL_CARDS_AZAR.forEach(card => {
      deck.push({ ...card, icon: '💀' });
    });
  }

  return shuffleDeck(deck);
}

export function shuffleDeck(deck) {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export class GameManager {
  constructor(isMultiplayer = false) {
    this.isMultiplayer = isMultiplayer
    this.gameState = {
      players: [],
      currentPlayerIndex: 0,
      deck: [],
      selectedBioma: null,
      actionTaken: false,
      skipNextTurn: {},
      waitingForAction: false,
      mode: isMultiplayer ? 'online' : 'local',
      activeAzarCards: {},
      blockedPlayers: {}
    }

    if (isMultiplayer) {
      this.multiplayer = new MultiplayerManager({
        createDeck: (playerBiomas) => createDeckForPlayers(playerBiomas),
        onRoomCreated: (room) => this.handleRoomCreated(room),
        onRoomJoined: (room) => this.handleRoomJoined(room),
        onRoomUpdate: (room) => this.handleRoomUpdate(room),
        onPlayersUpdate: (players) => this.handlePlayersUpdate(players)
      })
    }
  }

  handleRoomCreated(room) {
    showMessage(`Sala criada! Código: ${room.code}`)
  }

  handleRoomJoined(room) {
    showMessage(`Você entrou na sala ${room.code}`)
  }

  async handleRoomUpdate(room) {
    if (room.status === 'playing') {
      const state = await this.multiplayer.getCurrentState()
      this.syncMultiplayerState(state)

      document.getElementById('lobby-screen').classList.remove('active')
      document.getElementById('game-screen').classList.add('active')

      if (window.updateUI) {
        window.updateUI()
      }
    }
  }

  handlePlayersUpdate(players) {
    console.log('handlePlayersUpdate chamado com', players.length, 'jogadores')
    if (this.gameState.mode === 'online') {
      this.gameState.players = players.map(p => ({
        id: p.id,
        name: p.player_name,
        bioma: {
          id: p.bioma_id,
          name: p.bioma_name,
          icon: p.bioma_icon
        },
        biomaCards: p.bioma_cards || [],
        hand: p.hand || [],
        isHuman: p.id === this.multiplayer.playerId,
        isReady: p.is_ready,
        playerOrder: p.player_order,
        activeAzarCards: p.active_azar_cards || []
      }))

      console.log('Estado atualizado:', this.gameState.players.map(p => `${p.name} (${p.isReady ? 'pronto' : 'aguardando'})`))

      if (window.updateUI) {
        window.updateUI()
      }
    }
  }

  async syncMultiplayerState(state) {
    const { room, players } = state

    this.gameState.deck = room.deck || []
    this.gameState.currentPlayerIndex = room.current_player_index
    this.gameState.actionTaken = room.action_taken
    this.gameState.blockedPlayers = room.blocked_players || {}

    this.gameState.players = players.map(p => ({
      id: p.id,
      name: p.player_name,
      bioma: {
        id: p.bioma_id,
        name: p.bioma_name,
        icon: p.bioma_icon
      },
      biomaCards: p.bioma_cards || [],
      hand: p.hand || [],
      isHuman: p.id === this.multiplayer.playerId,
      playerOrder: p.player_order,
      activeAzarCards: p.active_azar_cards || []
    }))

    if (window.updateUI) {
      window.updateUI()
    }
  }

  async saveMultiplayerState() {
    if (!this.isMultiplayer) return

    const player = this.getCurrentPlayer()
    if (player && player.isHuman) {
      await this.multiplayer.updatePlayerCards(player.biomaCards, player.hand, player.activeAzarCards)
    }

    await this.multiplayer.updateRoom({
      deck: this.gameState.deck,
      current_player_index: this.gameState.currentPlayerIndex,
      action_taken: this.gameState.actionTaken,
      blocked_players: this.gameState.blockedPlayers || {}
    })
  }

  getCurrentPlayer() {
    return this.gameState.players[this.gameState.currentPlayerIndex]
  }

  getHumanPlayer() {
    return this.gameState.players.find(p => p.isHuman)
  }

  isCurrentPlayerHuman() {
    const player = this.getCurrentPlayer()
    return player && player.isHuman
  }
}

export function showMessage(text, type = 'info') {
  const banner = document.createElement('div')
  banner.className = 'message-banner'
  banner.textContent = text

  if (type === 'sorte') {
    banner.style.background = 'rgba(251, 191, 36, 0.95)'
    banner.style.color = '#1a3a1a'
  } else if (type === 'azar') {
    banner.style.background = 'rgba(220, 38, 38, 0.95)'
  }

  document.body.appendChild(banner)

  setTimeout(() => {
    banner.remove()
  }, 3000)
}
