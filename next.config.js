/** @type {import('next').NextConfig} */
const nextConfig = {
  // Emit a self-contained server with only the traced runtime dependencies.
  // Keeps the production image small instead of shipping all of node_modules.
  output: "standalone",
  experimental: {
    // Security upgrade policy recorded by the Next.js upgrade workflow.
    agentUpgrade: "security",
  },
}

module.exports = nextConfig
