import { pgTable, text, integer, timestamp, jsonb, unique, boolean, serial, primaryKey } from 'drizzle-orm/pg-core';

export const users = pgTable("users", {
	id: integer().generatedAlwaysAsIdentity().primaryKey(),
    firebaseId: text().notNull().unique(),
    email: text().notNull(),
    username: text().notNull(),
    name: text().notNull(),
	createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull()
})

export const recipes = pgTable("recipes", {
	id: integer().generatedAlwaysAsIdentity().primaryKey(),
    ownerId: text().notNull().references(() => users.firebaseId),
    title: text().notNull(),
    ingredients:  jsonb().notNull().default([]),
    steps: jsonb().notNull().default([]),
    imageUrl: text(),
    notes: text(),
    isPrivate: boolean().default(false),
    cookbooks: jsonb().default([]),
    sourceUrl: text(),
	createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull()
})

export const cookbooks = pgTable("cookbooks", {
    id: integer().generatedAlwaysAsIdentity().primaryKey(),
    ownerId:  text().notNull().references(() => users.firebaseId),
    title: text().notNull().default(""),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull()
})

export const starredRecipes = pgTable("starred_recipes", {
    userId: text().notNull().references(() => users.firebaseId),
    recipeId: integer().notNull().references(() => recipes.id),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
}, (table) => [
    primaryKey({ columns: [table.userId, table.recipeId] }),
])


// DATABASE_URL=postgresql://postgres:NiMZeVKyADgsdevNMydSEXAdRubdUoOY@caboose.proxy.rlwy.net:32201/railway bunx drizzle-kit push