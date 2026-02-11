CREATE TABLE "recipes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "recipes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"ownerId" integer NOT NULL,
	"title" text NOT NULL,
	"ingredients" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"notes" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "starred_recipes" (
	"userId" integer NOT NULL,
	"recipeId" integer NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "starred_recipes_userId_recipeId_pk" PRIMARY KEY("userId","recipeId")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "users_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"firebaseId" text NOT NULL,
	"email" text NOT NULL,
	"username" text NOT NULL,
	"name" text NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_firebaseId_unique" UNIQUE("firebaseId")
);
--> statement-breakpoint
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_ownerId_users_firebaseId_fk" FOREIGN KEY ("ownerId") REFERENCES "public"."users"("firebaseId") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "starred_recipes" ADD CONSTRAINT "starred_recipes_userId_users_firebaseId_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("firebaseId") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "starred_recipes" ADD CONSTRAINT "starred_recipes_recipeId_recipes_id_fk" FOREIGN KEY ("recipeId") REFERENCES "public"."recipes"("id") ON DELETE cascade ON UPDATE no action;