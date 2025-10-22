/*
  # Enable Realtime for multiplayer tables

  1. Changes
    - Enable Realtime for `game_rooms` table
    - Enable Realtime for `game_players` table
  
  2. Purpose
    - Allow real-time updates for room status changes
    - Allow real-time updates when players join, leave, or change ready status
    - Enable instant synchronization for multiplayer gameplay
*/

-- Enable realtime for game_rooms table
ALTER PUBLICATION supabase_realtime ADD TABLE game_rooms;

-- Enable realtime for game_players table
ALTER PUBLICATION supabase_realtime ADD TABLE game_players;