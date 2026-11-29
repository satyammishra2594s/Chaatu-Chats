import { describe, expect, it } from "vitest";
import { visiblePublicRooms } from "./room-access";

describe("visiblePublicRooms", () => {
  const rooms = [
    { id: "global", is_global: true, room_type: "public", visibility: "public" },
    { id: "joined", is_global: false, room_type: "public", visibility: "public" },
    { id: "other", is_global: false, room_type: "public", visibility: "public" },
    { id: "anonymous", is_global: false, room_type: "anonymous", visibility: "public" },
    { id: "hidden", is_global: false, room_type: "public", visibility: "hidden" },
  ];

  it("lists the global room and public rooms the member belongs to", () => {
    expect(visiblePublicRooms(rooms, new Set(["joined"])).map((room) => room.id))
      .toEqual(["global", "joined"]);
  });
});
