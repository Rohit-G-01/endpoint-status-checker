require('dotenv').config();
const express = require('express');
const path = require('path');
const EndpointMonitor = require('./index.js');

const app = express();
app.use(express.json());

const monitor = new EndpointMonitor();

// API to get current status
app.get('/api/status', (req, res) => {
	const results = monitor.getLastResults();
	res.json({
		updatedAt: results && results.length ? results[results.length - 1].timestamp : null,
		endpoints: monitor.endpoints,
		results
	});
});

// API to trigger an immediate check
app.post('/api/check', async (req, res) => {
	try {
		const results = await monitor.checkAllEndpoints();
		res.json({ ok: true, results });
	} catch (err) {
		res.status(500).json({ ok: false, error: err.message });
	}
});

// Serve static UI
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => {
	res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const port = parseInt(process.env.PORT, 10) || 3000;

// Start periodic monitoring
const intervalArg = process.env.UI_CHECK_INTERVAL_MS ? parseInt(process.env.UI_CHECK_INTERVAL_MS, 10) : 60000;
monitor.startMonitoring(intervalArg).catch(console.error);

app.listen(port, () => {
	console.log(`Web UI available at http://localhost:${port}`);
}); 