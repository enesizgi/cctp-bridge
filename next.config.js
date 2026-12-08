/** @type {import('next').NextConfig} */
const nextConfig = {
  // Emit a self-contained server with only the traced runtime dependencies.
  // Keeps the production image small instead of shipping all of node_modules.
  output: "standalone",
  experimental: {
    // Security upgrade policy recorded by the Next.js upgrade workflow.
    agentUpgrade: "security",
    // Docker sets NEXT_BUILD_CPUS=6 for static-generation workers (8-core host).
    ...(process.env.NEXT_BUILD_CPUS
      ? {
          cpus: Number(process.env.NEXT_BUILD_CPUS),
          memoryBasedWorkersCount: false,
        }
      : {}),
  },
}

module.exports = nextConfig
