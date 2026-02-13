module.exports = {
  apps: [
    {
      name: "sales734floors",
      script: "server.js",
      cwd: "C:/inetapp/MyFlooringStore/backend",
      env: {
        NODE_ENV: "production",
        PORT: 5000,
      },
      watch: false,
      autorestart: true,
      max_memory_restart: "500M",
      // 🩺 Health check
      exp_backoff_restart_delay: 5000,
      // optional: you can add a cron restart for safety
      cron_restart: "0 4 * * *", // restarts daily at 4AM
    },
  ],
};
