import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db";
import { nextCookies } from "better-auth/next-js";
import { account, schema, user } from "@/db/schema";
import { anonymous } from "better-auth/plugins";
import { eq, and } from "drizzle-orm";
import { revalidateTag } from "next/cache";

export const auth = betterAuth({
	emailAndPassword: {
		enabled: false,
	},
	secret: process.env.BETTER_AUTH_SECRET!,
	socialProviders: {
		discord: {
			clientId: process.env.DISCORD_CLIENT_ID!,
			clientSecret: process.env.DISCORD_CLIENT_SECRET!,
			scope: ["role_connections.write"],
		},
	},
	database: drizzleAdapter(db, {
		provider: "pg",
		schema,
	}),
	user: {
		additionalFields: {
			score: {
				defaultValue: 0,
				required: true,
				type: "number",
				input: false,
			},
		},
	},
	plugins: [
		nextCookies(),
		anonymous({
			onLinkAccount: async ({ anonymousUser, newUser }) => {
				const score = (
					await db
						.select({ score: user.score })
						.from(user)
						.where(eq(user.id, anonymousUser.user.id))
				)[0].score;

				const discord = (
					await db
						.select({ token: account.accessToken })
						.from(account)
						.where(
							and(
								eq(account.userId, newUser.user.id),
								eq(account.providerId, "discord"),
							),
						)
				)[0];

				try {
					await fetch(
						`https://discord.com/api/v10/users/@me/applications/${process.env.DISCORD_CLIENT_ID}/role-connection`,
						{
							method: "PUT",
							headers: {
								Authorization: `Bearer ${discord.token}`,
								"Content-Type": "application/json",
							},
							body: JSON.stringify({
								platform_name: "Global Spelling Bee",
								metadata: { score },
							}),
						},
					);
				} catch (e) {
					console.error("discord push threw:", e);
				}

				await db
					.update(user)
					.set({ score: score })
					.where(eq(user.id, newUser.user.id));
				revalidateTag("scoreboard", "max");
			},
		}),
	],
});
