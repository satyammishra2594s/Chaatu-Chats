export type RoomAccessRecord = {
  id: string;
  is_global: boolean;
  room_type: string;
  visibility: string;
};

/**
 * This controls which room links the UI displays. Supabase RLS remains the
 * authority for reading and writing room data.
 */
export function visiblePublicRooms<T extends RoomAccessRecord>(
  rooms: T[],
  memberRoomIds: ReadonlySet<string>,
): T[] {
  return rooms.filter(
    (room) =>
      room.visibility === "public" &&
      room.room_type === "public" &&
      (room.is_global || memberRoomIds.has(room.id)),
  );
}
