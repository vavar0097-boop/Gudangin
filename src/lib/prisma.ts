import { neonConfig } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import { after } from "next/server";
import { PrismaClient } from "@/generated/prisma/client";

type OpenNextRequestStore = {
  requestCache?: {
    getOrCreate<K, V>(key: string): Map<K, V>;
  };
};

type OpenNextRuntime = typeof globalThis & {
  __openNextAls?: {
    getStore(): OpenNextRequestStore | undefined;
  };
};

const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: PrismaClient;
};

function createPrismaClient(connectionString: string) {
  return new PrismaClient({
    adapter: new PrismaNeon({ connectionString }),
  });
}

export function getPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  if (typeof WebSocket !== "undefined") {
    neonConfig.webSocketConstructor = WebSocket;
  }

  const requestCache = (globalThis as OpenNextRuntime).__openNextAls
    ?.getStore()
    ?.requestCache;

  if (requestCache) {
    const clients = requestCache.getOrCreate<string, PrismaClient>(
      "gudangin:prisma-client",
    );
    const requestClient = clients.get("client");
    if (requestClient) {
      return requestClient;
    }

    const prisma = createPrismaClient(connectionString);
    clients.set("client", prisma);
    after(async () => {
      await prisma.$disconnect();
    });
    return prisma;
  }

  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient(connectionString);
  }

  return globalForPrisma.prisma;
}
