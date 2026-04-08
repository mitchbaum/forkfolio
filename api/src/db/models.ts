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
    userId: text().notNull().references(() => users.firebaseId, { onDelete: "cascade" }),
    recipeId: integer().notNull().references(() => recipes.id, { onDelete: "cascade" }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
}, (table) => [
    primaryKey({ columns: [table.userId, table.recipeId] }),
])

export const recipeCookbooks = pgTable("recipe_cookbooks", {
    userId: text().notNull().references(() => users.firebaseId, { onDelete: "cascade" }),
    recipeId: integer().notNull().references(() => recipes.id, { onDelete: "cascade" }),
    cookbookId: integer().notNull().references(() => cookbooks.id, { onDelete: "cascade" }),
    assignedAt: timestamp({ withTimezone: true }).defaultNow().notNull()
}, (table) => [
    unique().on(table.userId, table.recipeId, table.cookbookId)
])

// DATABASE_URL=postgresql://postgres:NiMZeVKyADgsdevNMydSEXAdRubdUoOY@caboose.proxy.rlwy.net:32201/railway bunx drizzle-kit push