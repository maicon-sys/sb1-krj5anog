/*
  # Adicionar campo host_player_id às salas

  1. Mudanças
    - Adiciona coluna `host_player_id` na tabela `game_rooms`
    - Esta coluna armazena o ID do jogador que criou a sala (dono da sala)
    - Apenas o dono da sala pode iniciar a partida
  
  2. Observações
    - O campo pode ser NULL temporariamente durante a criação da sala
    - É atualizado assim que o jogador criador escolhe seu bioma
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'game_rooms' AND column_name = 'host_player_id'
  ) THEN
    ALTER TABLE game_rooms ADD COLUMN host_player_id uuid;
  END IF;
END $$;
