# Email Alert System for Endpoint Monitoring

A Node.js application that monitors multiple HTTP endpoints and sends email alerts based on status codes and response conditions. Features a web dashboard for real-time status monitoring.

## Features

- **Multi-Endpoint Monitoring**: Monitor multiple endpoints simultaneously with custom names
- **Web Dashboard**: Real-time status monitoring with auto-refresh and manual check buttons
- **Custom HTTP Methods**: Support for GET, POST, PUT, DELETE with custom headers and bodies
- **JSON-RPC Support**: Built-in support for JSON-RPC endpoints (POST with JSON payload)
- **Email Alerts**: Sends detailed HTML email notifications with endpoint-specific information
- **Configurable Alerts**: Choose when to send alerts (success, error, timeout) per endpoint
- **Response Time Tracking**: Monitors endpoint response times
- **PM2 Deployment**: Production-ready deployment with PM2 process manager
- **Flexible Configuration**: Environment-based configuration with multiple setup methods

## Quick Start

### 1. Installation
```bash
git clone <repository>
cd Email-alert-code
npm install
```

### 2. Configuration
```bash
cp .env.example .env
# Edit .env with your endpoints and email settings
```

### 3. Run with PM2 (Recommended)
```bash
# Install PM2 globally
sudo npm install -g pm2

# Start the application
pm2 start ecosystem.config.js

# Enable auto-start on reboot
pm2 save
pm2 startup
```

### 4. Access Web Dashboard
Open your browser to: `http://localhost:3000`

## Configuration

### Email Setup
```env
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password  # Use Gmail App Password
EMAIL_FROM=your-email@gmail.com
EMAIL_TO=recipient@example.com
```

**Note**: For Gmail, enable 2-factor authentication and generate an App Password.

### Endpoint Configuration

You have three methods to configure endpoints. Choose **ONE**:

#### Method 1: Single Endpoint
```env
TARGET_ENDPOINT=https://api.example.com/health
TARGET_ENDPOINT_NAME=production-backend
TARGET_ENDPOINT_METHOD=GET
TARGET_ENDPOINT_BODY={"optional":"json body"}
```

#### Method 2: Multiple Endpoints (Simple)
```env
TARGET_ENDPOINTS=https://api1.com/health,https://api2.com/status,https://rpc.example.com
TARGET_ENDPOINTS_NAMES=production-backend,staging-backend,mainnet-rpc
TARGET_ENDPOINTS_METHODS=GET,GET,POST
```

#### Method 3: Named Endpoints (Advanced)
```env
NAMED_ENDPOINTS=[{"url":"https://rpc.example.com","name":"mainnet-rpc","method":"POST","headers":{"Content-Type":"application/json"},"body":{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}},{"url":"https://api.example.com/health","name":"api-health","method":"GET"}]
```

### Global Settings
```env
REQUEST_TIMEOUT=30000
ALERT_ON_SUCCESS=false
ALERT_ON_ERROR=true
ALERT_ON_TIMEOUT=true
PORT=3000
UI_CHECK_INTERVAL_MS=300000  # 5 minutes
```

## Usage

### PM2 Commands
```bash
# Start the application
pm2 start ecosystem.config.js

# View logs
pm2 logs endpoint-monitor

# Restart after config changes
pm2 restart endpoint-monitor

# Stop the application
pm2 stop endpoint-monitor

# Delete the application
pm2 delete endpoint-monitor

# View status
pm2 status
```

### Manual Commands
```bash
# Start with web UI (development)
npm start

# Monitor only (no web UI)
npm run monitor

# Single check
npm run monitor -- --once

# Custom interval
npm run monitor -- --interval=300000  # 5 minutes
```

### API Endpoints
```bash
# Get current status
curl http://localhost:3000/api/status

# Trigger immediate check
curl -X POST http://localhost:3000/api/check
```

## Web Dashboard

The dashboard provides:
- Real-time endpoint status (UP/DOWN)
- Response times and status codes
- Last check timestamps
- Manual "Check Now" button
- Auto-refresh every 10 minutes
- Clickable endpoint URLs

### Dashboard Features
- **Status Indicators**: Green (UP) / Red (DOWN) / Gray (Unknown)
- **Response Times**: Shows in milliseconds
- **Endpoint Names**: Custom display names instead of generic "Endpoint 1"
- **Auto-refresh**: Updates every 10 minutes automatically
- **Manual Refresh**: Click "Check Now" for immediate check

## JSON-RPC Support

For blockchain RPC endpoints that require JSON-RPC:

```env
NAMED_ENDPOINTS=[{"url":"https://rpc.example.com","name":"mainnet-rpc","method":"POST","headers":{"Content-Type":"application/json"},"body":{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}}]
```

This sends a proper JSON-RPC request and expects a 200 response instead of 405.

## Email Alerts

### Alert Types
- **SUCCESS**: When endpoint returns 2xx status (if enabled)
- **ERROR**: When endpoint returns 4xx/5xx status
- **TIMEOUT**: When request times out

### Email Content
- Alert type and timestamp
- Endpoint name and URL
- Status code and response time
- Full response data (if available)
- Error details (if applicable)

### Example Email
```
Subject: [ERROR] Endpoint Alert - mainnet-rpc

Alert Type: ERROR
Endpoint Name: mainnet-rpc
Timestamp: 2024-01-15T10:30:45.123Z
Endpoint URL: https://rpc.example.com
Status Code: 500
Status Text: Internal Server Error
Response Time: 1250ms
```

## Monitoring Intervals

- **Backend Checks**: Every 5 minutes (configurable via `UI_CHECK_INTERVAL_MS`)
- **Dashboard Refresh**: Every 10 minutes (configurable in `public/index.html`)
- **Sequential Checking**: 1-second delay between endpoints to be respectful

## Deployment

### Production Setup
1. **Install PM2**: `sudo npm install -g pm2`
2. **Configure Environment**: Edit `.env` with your settings
3. **Start Application**: `pm2 start ecosystem.config.js`
4. **Enable Auto-start**: `pm2 save && pm2 startup`
5. **Monitor**: `pm2 logs endpoint-monitor`

### Environment Variables
- `PORT`: Web server port (default: 3000)
- `UI_CHECK_INTERVAL_MS`: Monitoring interval (default: 300000 = 5 minutes)
- `REQUEST_TIMEOUT`: HTTP request timeout (default: 30000ms)

### Security Considerations
- Store sensitive data in `.env` (never commit to git)
- Use App Passwords for email services
- Consider firewall rules for the web dashboard
- Use HTTPS in production

## Troubleshooting

### Email Not Sending
1. Check Gmail App Password setup
2. Verify SMTP settings
3. Check firewall/network restrictions

### Endpoints Not Responding
1. Verify URLs are correct
2. Check network connectivity
3. Adjust timeout settings
4. Use correct HTTP methods (GET vs POST)

### Dashboard Not Loading
1. Check if server is running: `pm2 status`
2. Verify port 3000 is accessible
3. Check logs: `pm2 logs endpoint-monitor`

### High Response Times
1. Check network connection
2. Consider increasing `REQUEST_TIMEOUT`
3. Monitor target endpoint performance

## File Structure
```
Email-alert-code/
├── index.js              # Core monitoring logic
├── server.js             # Express web server
├── ecosystem.config.js   # PM2 configuration
├── package.json          # Dependencies
├── .env                  # Environment configuration
├── .env.example          # Configuration template
├── public/
│   └── index.html        # Web dashboard
└── README.md             # This file
```

## License

MIT License - feel free to use and modify as needed. 