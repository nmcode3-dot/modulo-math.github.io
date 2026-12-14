// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createUser, testDb } from "./db";

let db: PGlite;
beforeAll(async () => {
  db = await testDb();
}, 60_000);

const add = (user: string, name: string, rating: number) =>
  asUser(db, user, (tx) => tx.query("insert into ranked_scores (user_id, display_name, rating, peak, matches) values ($1, $2, $3, $3, 1)", [user, name, rating]));

describe("Players compete on an online leaderboard", () => {
  it("A signed-out visitor can see a player's name and rating on the leaderboard", async () => {
    const ada = await createUser(db, "ada-view@test.dev");
    await add(ada, "Ada V", 1240);
    const { rows } = await asUser(db, null, (tx) => tx.query("select display_name, rating from ranked_scores where user_id = $1", [ada]));
    expect(rows).toEqual([{ display_name: "Ada V", rating: 1240 }]);
  });

  it("A player can update their own rating after a match", async () => {
    const bo = await createUser(db, "bo-own@test.dev");
    await add(bo, "Bo", 1000);
    await asUser(db, bo, (tx) => tx.query("update ranked_scores set rating = 1060 where user_id = $1", [bo]));
    const { rows } = await db.query("select rating from ranked_scores where user_id = $1", [bo]);
    expect(rows).toEqual([{ rating: 1060 }]);
  });

  it("A player can't change another player's rating", async () => {
    const cy = await createUser(db, "cy-victim@test.dev");
    const di = await createUser(db, "di-cheat@test.dev");
    await add(cy, "Cy", 1500);
    await asUser(db, di, (tx) => tx.query("update ranked_scores set rating = 0 where user_id = $1", [cy]));
    const { rows } = await db.query("select rating from ranked_scores where user_id = $1", [cy]);
    expect(rows).toEqual([{ rating: 1500 }]);
  });

  it("A player can't add a leaderboard entry under someone else's account", async () => {
    const eve = await createUser(db, "eve-fake@test.dev");
    const fay = await createUser(db, "fay-target@test.dev");
    await expect(asUser(db, eve, (tx) => tx.query("insert into ranked_scores (user_id, display_name) values ($1, 'Fay')", [fay]))).rejects.toThrow();
  });

  it("A signed-out visitor can't add a leaderboard entry", async () => {
    const gus = await createUser(db, "gus-anon@test.dev");
    await expect(asUser(db, null, (tx) => tx.query("insert into ranked_scores (user_id, display_name) values ($1, 'Gus')", [gus]))).rejects.toThrow();
  });
});
