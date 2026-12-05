import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "./prisma.js";

type StorySeed = {
  slug: string;
  title: string;
  kind: string;
  content: Prisma.InputJsonObject;
  assessment: Prisma.InputJsonValue;
};

/** A changed curated snapshot invalidates older offline answers; an identical seed does not. */
export async function seedStory(data: StorySeed): Promise<void> {
  await prisma.story.upsert({ where: { slug: data.slug }, create: data, update: {} });
  await prisma.story.updateMany({
    where: {
      slug: data.slug,
      OR: [
        { title: { not: data.title } },
        { kind: { not: data.kind } },
        { NOT: { content: { equals: data.content } } },
        { assessment: { equals: Prisma.DbNull } },
        { NOT: { assessment: { equals: data.assessment } } },
      ],
    },
    data: { ...data, contentVersion: { increment: 1 } },
  });
}
