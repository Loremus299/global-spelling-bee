"use server";

import { auth } from "@/auth";
import { db } from "@/db";
import { gameSessions, user } from "@/db/schema";
import { log } from "@/logger";
import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { headers } from "next/headers";

export async function updateScore(id: string) {
	log.withContext({ id }).info("triggered update score");
	updateTag("scoreboard");
	try {
		const session = (
			await db.select().from(gameSessions).where(eq(gameSessions.id, id))
		)[0];

		const token = await auth.api.getAccessToken({
			body: { providerId: "discord" },
			headers: await headers(),
		});

		const res = await fetch(
			`https://discord.com/api/v10/users/@me/applications/${process.env.DISCORD_CLIENT_ID}/role-connection`,
			{
				method: "PUT",
				headers: {
					Authorization: `Bearer ${token.accessToken}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					platform_name: "Global Spelling Bee",
					metadata: { score: session.tempScore },
				}),
			},
		);

		log.info(`discord push: ${res.status} ${await res.text()}`);

		await db
			.update(user)
			.set({ score: session.tempScore })
			.where(eq(user.id, session.master));
		await db.delete(gameSessions).where(eq(gameSessions.id, id));
		log.info("update score exited successfully");
	} catch (e) {
		log.withError(e).error("update score exited with failure");
	} finally {
		log.clearContext(["id"]);
	}
}
