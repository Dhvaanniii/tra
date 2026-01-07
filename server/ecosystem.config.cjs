module.exports = {
  apps: [
    {
      name: "transaction-backend",
      cwd: __dirname,
      script: "server.js",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "300M",
      env: {
        NODE_ENV: "production"
      }
    },
    {
      name: "transaction-frontend",
      cwd: __dirname + "/..",
      script: "./node_modules/vite/bin/vite.js",
      args: ["--port", "5173", "--host"],
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "300M",
      env: {
        NODE_ENV: "development"
      }
    }
  ]
};
