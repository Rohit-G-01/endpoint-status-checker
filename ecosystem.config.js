module.exports = {
	apps: [
		{
			name: 'endpoint-monitor',
			script: 'server.js',
			instances: 1,
			exec_mode: 'fork', // keep single instance to avoid duplicate checks/emails
			watch: false,
			env: {
				NODE_ENV: 'production',
				UI_CHECK_INTERVAL_MS: '300000'
				// You can override or add env vars here if needed, e.g.:
				// PORT: '3000',
				// UI_CHECK_INTERVAL_MS: '60000'
			}
		}
	]
}; 