// PM2 Ecosystem Configuration for PharmacyIA
// Deploy: pm2 start ecosystem.config.js --env production

module.exports = {
  apps: [
    {
      name: 'pharmacyia',
      script: 'npm',
      args: 'start',
      cwd: '/var/www/pharmacyia',

      // Cluster mode for 50+ concurrent users
      instances: 'max',
      exec_mode: 'cluster',

      // Environment
      env: {
        NODE_ENV: 'development',
        PORT: 3000
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000
      },

      // Auto-restart on failure
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',

      // Logs
      log_file: '/var/log/pharmacyia/combined.log',
      out_file: '/var/log/pharmacyia/out.log',
      error_file: '/var/log/pharmacyia/error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',

      // Graceful shutdown
      kill_timeout: 5000,
      wait_ready: true,
      listen_timeout: 10000
    }
  ]
};
