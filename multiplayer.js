import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase = createClient(supabaseUrl, supabaseKey)

export class MultiplayerManager {
  constructor(gameCallbacks) {
    this.callbacks = gameCallbacks
    this.roomId = null
    this.playerId = null
    this.playerName = null
    this.subscription = null
    this.isHost = false
  }

  generateRoomCode() {
    return Math.random().toString(36).substring(2, 8).toUpperCase()
  }

  async createRoom(playerName) {
    try {
      const code = this.generateRoomCode()
      const tempPlayerId = crypto.randomUUID()

      const { data: room, error: roomError } = await supabase
        .from('game_rooms')
        .insert({
          code,
          status: 'waiting',
          host_player_id: tempPlayerId
        })
        .select()
        .single()

      if (roomError) throw roomError

      this.roomId = room.id
      this.playerName = playerName
      this.tempHostId = tempPlayerId
      this.isHost = true

      this.callbacks.onRoomCreated(room)
      this.subscribeToRoom(room.id)

      return room
    } catch (error) {
      console.error('Erro ao criar sala:', error)
      throw error
    }
  }

  async joinRoom(code, playerName) {
    try {
      const { data: room, error: roomError } = await supabase
        .from('game_rooms')
        .select('*')
        .eq('code', code.toUpperCase())
        .maybeSingle()

      if (roomError) throw roomError
      if (!room) throw new Error('Sala não encontrada')

      if (room.status !== 'waiting') {
        throw new Error('Esta sala já está em jogo')
      }

      const { data: existingPlayers } = await supabase
        .from('game_players')
        .select('*')
        .eq('room_id', room.id)

      if (existingPlayers && existingPlayers.length >= 4) {
        throw new Error('Sala cheia (máximo 4 jogadores)')
      }

      this.roomId = room.id
      this.playerName = playerName
      this.isHost = false

      this.subscribeToRoom(room.id)
      this.callbacks.onRoomJoined(room)

      return room
    } catch (error) {
      console.error('Erro ao entrar na sala:', error)
      throw error
    }
  }

  async addPlayer(bioma) {
    try {
      const { data: existingPlayers } = await supabase
        .from('game_players')
        .select('player_order')
        .eq('room_id', this.roomId)
        .order('player_order', { ascending: false })

      const nextOrder = existingPlayers && existingPlayers.length > 0
        ? existingPlayers[0].player_order + 1
        : 0

      const { data: player, error } = await supabase
        .from('game_players')
        .insert({
          room_id: this.roomId,
          player_name: this.playerName,
          bioma_id: bioma.id,
          bioma_name: bioma.name,
          bioma_icon: bioma.icon,
          player_order: nextOrder,
          is_ready: false
        })
        .select()
        .single()

      if (error) throw error

      this.playerId = player.id

      if (this.tempHostId) {
        await supabase
          .from('game_rooms')
          .update({ host_player_id: player.id })
          .eq('id', this.roomId)
        delete this.tempHostId
      }

      await this.loadPlayers()

      return player
    } catch (error) {
      console.error('Erro ao adicionar jogador:', error)
      throw error
    }
  }

  async setReady() {
    try {
      const { error } = await supabase
        .from('game_players')
        .update({ is_ready: true })
        .eq('id', this.playerId)

      if (error) throw error

      await this.loadPlayers()
    } catch (error) {
      console.error('Erro ao marcar como pronto:', error)
      throw error
    }
  }

  async startGame() {
    try {
      const { data: room } = await supabase
        .from('game_rooms')
        .select('host_player_id')
        .eq('id', this.roomId)
        .single()

      if (room.host_player_id !== this.playerId) {
        throw new Error('Apenas o dono da sala pode iniciar o jogo')
      }

      const { data: players } = await supabase
        .from('game_players')
        .select('*')
        .eq('room_id', this.roomId)
        .order('player_order')

      if (players.length < 2) {
        throw new Error('Mínimo de 2 jogadores necessário')
      }

      const allReady = players.every(p => p.is_ready)
      if (!allReady) {
        throw new Error('Todos os jogadores devem estar prontos')
      }

      const playerBiomas = players.map(p => p.bioma_id)
      const deck = this.callbacks.createDeck(playerBiomas)

      for (const player of players) {
        const hand = []
        for (let i = 0; i < 3; i++) {
          if (deck.length > 0) {
            hand.push(deck.pop())
          }
        }

        await supabase
          .from('game_players')
          .update({ hand })
          .eq('id', player.id)
      }

      await supabase
        .from('game_rooms')
        .update({
          status: 'playing',
          deck,
          current_player_index: 0,
          action_taken: false,
          updated_at: new Date().toISOString()
        })
        .eq('id', this.roomId)

    } catch (error) {
      console.error('Erro ao iniciar jogo:', error)
      throw error
    }
  }

  async updatePlayerCards(biomaCards, hand, activeAzarCards = []) {
    try {
      const { error } = await supabase
        .from('game_players')
        .update({
          bioma_cards: biomaCards,
          hand,
          active_azar_cards: activeAzarCards
        })
        .eq('id', this.playerId)

      if (error) throw error
    } catch (error) {
      console.error('Erro ao atualizar cartas:', error)
      throw error
    }
  }

  async updateRoom(updates) {
    try {
      const { error } = await supabase
        .from('game_rooms')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', this.roomId)

      if (error) throw error
    } catch (error) {
      console.error('Erro ao atualizar sala:', error)
      throw error
    }
  }

  async nextTurn() {
    try {
      const { data: room } = await supabase
        .from('game_rooms')
        .select('current_player_index')
        .eq('id', this.roomId)
        .single()

      const { data: players } = await supabase
        .from('game_players')
        .select('*')
        .eq('room_id', this.roomId)
        .order('player_order')

      const nextIndex = (room.current_player_index + 1) % players.length

      await supabase
        .from('game_rooms')
        .update({
          current_player_index: nextIndex,
          action_taken: false,
          updated_at: new Date().toISOString()
        })
        .eq('id', this.roomId)

    } catch (error) {
      console.error('Erro ao passar turno:', error)
      throw error
    }
  }

  subscribeToRoom(roomId) {
    this.subscription = supabase
      .channel(`room:${roomId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'game_rooms',
          filter: `id=eq.${roomId}`
        },
        (payload) => {
          this.callbacks.onRoomUpdate(payload.new)
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'game_players',
          filter: `room_id=eq.${roomId}`
        },
        () => {
          this.loadPlayers()
        }
      )
      .subscribe()
  }

  async loadPlayers() {
    try {
      const { data: players } = await supabase
        .from('game_players')
        .select('*')
        .eq('room_id', this.roomId)
        .order('player_order')

      console.log('loadPlayers chamado:', players?.length, 'jogadores')

      if (players) {
        this.callbacks.onPlayersUpdate(players)
      }
    } catch (error) {
      console.error('Erro ao carregar jogadores:', error)
    }
  }

  async getCurrentState() {
    try {
      const { data: room } = await supabase
        .from('game_rooms')
        .select('*')
        .eq('id', this.roomId)
        .single()

      const { data: players } = await supabase
        .from('game_players')
        .select('*')
        .eq('room_id', this.roomId)
        .order('player_order')

      return { room, players }
    } catch (error) {
      console.error('Erro ao carregar estado:', error)
      throw error
    }
  }

  cleanup() {
    if (this.subscription) {
      this.subscription.unsubscribe()
    }
  }
}
