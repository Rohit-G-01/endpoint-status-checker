require('dotenv').config();
const axios = require('axios');
const nodemailer = require('nodemailer');

class EndpointMonitor {
    constructor() {
        this.transporter = this.createTransporter();
        this.config = {
            timeout: parseInt(process.env.REQUEST_TIMEOUT) || 10000,
            alertOnSuccess: process.env.ALERT_ON_SUCCESS === 'true',
            alertOnError: process.env.ALERT_ON_ERROR !== 'false',
            alertOnTimeout: process.env.ALERT_ON_TIMEOUT !== 'false'
        };
        this.endpoints = this.parseEndpoints();
        this.lastResults = [];
    }

    parseEndpoints() {
        // Support for multiple endpoints via environment variables
        const endpoints = [];
        
        // Check for single endpoint (backward compatibility)
        if (process.env.TARGET_ENDPOINT) {
            const singleName = process.env.TARGET_ENDPOINT_NAME || 'Default Endpoint';
            const singleMethod = (process.env.TARGET_ENDPOINT_METHOD || 'GET').toUpperCase();
            let singleBody = undefined;
            if (process.env.TARGET_ENDPOINT_BODY) {
                try {
                    singleBody = JSON.parse(process.env.TARGET_ENDPOINT_BODY);
                } catch (_) {
                    singleBody = process.env.TARGET_ENDPOINT_BODY;
                }
            }
            endpoints.push({
                url: process.env.TARGET_ENDPOINT,
                name: singleName,
                method: singleMethod,
                headers: {},
                body: singleBody,
                successStatusCodes: undefined,
                alertOnSuccess: this.config.alertOnSuccess,
                alertOnError: this.config.alertOnError,
                alertOnTimeout: this.config.alertOnTimeout
            });
        }

        // Check for multiple endpoints (comma-separated)
        if (process.env.TARGET_ENDPOINTS) {
            const endpointUrls = process.env.TARGET_ENDPOINTS.split(',').map(url => url.trim()).filter(Boolean);
            const endpointNames = process.env.TARGET_ENDPOINTS_NAMES ? process.env.TARGET_ENDPOINTS_NAMES.split(',').map(n => n.trim()) : [];
            const endpointMethods = process.env.TARGET_ENDPOINTS_METHODS ? process.env.TARGET_ENDPOINTS_METHODS.split(',').map(m => (m.trim().toUpperCase() || 'GET')) : [];
            endpointUrls.forEach((url, index) => {
                const name = endpointNames[index] || `Endpoint ${index + 1}`;
                const method = endpointMethods[index] || 'GET';
                endpoints.push({
                    url: url,
                    name: name,
                    method,
                    headers: {},
                    body: undefined,
                    successStatusCodes: undefined,
                    alertOnSuccess: this.config.alertOnSuccess,
                    alertOnError: this.config.alertOnError,
                    alertOnTimeout: this.config.alertOnTimeout
                });
            });
        }

        // Check for named endpoints (JSON format)
        if (process.env.NAMED_ENDPOINTS) {
            try {
                const namedEndpoints = JSON.parse(process.env.NAMED_ENDPOINTS);
                namedEndpoints.forEach(endpoint => {
                    endpoints.push({
                        url: endpoint.url,
                        name: endpoint.name || 'Unnamed Endpoint',
                        method: (endpoint.method || 'GET').toUpperCase(),
                        headers: endpoint.headers || {},
                        body: endpoint.body,
                        successStatusCodes: Array.isArray(endpoint.successStatusCodes) ? endpoint.successStatusCodes : undefined,
                        alertOnSuccess: endpoint.alertOnSuccess !== undefined ? endpoint.alertOnSuccess : this.config.alertOnSuccess,
                        alertOnError: endpoint.alertOnError !== undefined ? endpoint.alertOnError : this.config.alertOnError,
                        alertOnTimeout: endpoint.alertOnTimeout !== undefined ? endpoint.alertOnTimeout : this.config.alertOnTimeout
                    });
                });
            } catch (error) {
                console.error('Error parsing NAMED_ENDPOINTS:', error.message);
            }
        }

        // Default endpoint if none configured
        if (endpoints.length === 0) {
            endpoints.push({
                url: 'https://httpbin.org/status/200',
                name: 'Default Test Endpoint',
                method: 'GET',
                headers: {},
                body: undefined,
                successStatusCodes: undefined,
                alertOnSuccess: this.config.alertOnSuccess,
                alertOnError: this.config.alertOnError,
                alertOnTimeout: this.config.alertOnTimeout
            });
        }

        return endpoints;
    }

    createTransporter() {
        return nodemailer.createTransport({
            host: process.env.EMAIL_HOST,
            port: process.env.EMAIL_PORT,
            secure: false, // true for 465, false for other ports
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });
    }

    async checkEndpoint(endpoint) {
        const startTime = Date.now();
        const timestamp = new Date().toISOString();
        
        try {
            console.log(`[${timestamp}] Checking ${endpoint.name}: ${endpoint.method || 'GET'} ${endpoint.url}`);
            
            const axiosConfig = {
                method: endpoint.method || 'GET',
                url: endpoint.url,
                timeout: this.config.timeout,
                headers: endpoint.headers || {},
                validateStatus: () => true // Don't throw on any status code
            };

            const methodUpper = (endpoint.method || 'GET').toUpperCase();
            if (endpoint.body !== undefined && ['POST','PUT','PATCH','DELETE'].includes(methodUpper)) {
                axiosConfig.data = endpoint.body;
                if (!axiosConfig.headers['Content-Type'] && !axiosConfig.headers['content-type']) {
                    axiosConfig.headers['Content-Type'] = 'application/json';
                }
            }

            const response = await axios(axiosConfig);

            const responseTime = Date.now() - startTime;
            const statusCode = response.status;
            const statusText = response.statusText;

            console.log(`[${timestamp}] ${endpoint.name}: ${statusCode} ${statusText}, Response Time: ${responseTime}ms`);

            // Determine if considered success
            let isSuccess;
            if (Array.isArray(endpoint.successStatusCodes) && endpoint.successStatusCodes.length > 0) {
                isSuccess = endpoint.successStatusCodes.includes(statusCode);
            } else {
                isSuccess = statusCode >= 200 && statusCode < 300;
            }

            // Determine if we should send an alert
            let shouldAlert = false;
            let alertType = '';

            if (isSuccess) {
                if (endpoint.alertOnSuccess) {
                    shouldAlert = true;
                    alertType = 'SUCCESS';
                }
            } else {
                if (endpoint.alertOnError) {
                    shouldAlert = true;
                    alertType = 'ERROR';
                }
            }

            if (shouldAlert) {
                await this.sendEmailAlert({
                    timestamp,
                    statusCode,
                    statusText,
                    responseTime,
                    alertType,
                    endpoint: endpoint.url,
                    endpointName: endpoint.name,
                    responseData: response.data
                });
            }

            return {
                timestamp,
                endpointName: endpoint.name,
                endpoint: endpoint.url,
                statusCode,
                statusText,
                responseTime,
                success: isSuccess
            };

        } catch (error) {
            const responseTime = Date.now() - startTime;
            console.error(`[${timestamp}] Error checking ${endpoint.name}:`, error.message);

            let shouldAlert = false;
            let alertType = '';

            if (error.code === 'ECONNABORTED' || (error.message && error.message.includes('timeout'))) {
                if (endpoint.alertOnTimeout) {
                    shouldAlert = true;
                    alertType = 'TIMEOUT';
                }
            } else if (endpoint.alertOnError) {
                shouldAlert = true;
                alertType = 'ERROR';
            }

            if (shouldAlert) {
                await this.sendEmailAlert({
                    timestamp,
                    statusCode: 'N/A',
                    statusText: error.message,
                    responseTime,
                    alertType,
                    endpoint: endpoint.url,
                    endpointName: endpoint.name,
                    error: error.message
                });
            }

            return {
                timestamp,
                endpointName: endpoint.name,
                endpoint: endpoint.url,
                statusCode: 'N/A',
                statusText: error.message,
                responseTime,
                success: false
            };
        }
    }

    async checkAllEndpoints() {
        console.log(`\n[${new Date().toISOString()}] Starting check of ${this.endpoints.length} endpoint(s)...`);
        
        const results = [];
        
        // Check endpoints sequentially to avoid overwhelming the system
        for (const endpoint of this.endpoints) {
            const result = await this.checkEndpoint(endpoint);
            results.push(result);
            
            // Small delay between checks to be respectful to servers
            if (this.endpoints.length > 1) {
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }
        
        this.lastResults = results;
        console.log(`[${new Date().toISOString()}] Completed check of ${this.endpoints.length} endpoint(s)\n`);
        return results;
    }

    getLastResults() {
        return this.lastResults;
    }

    async sendEmailAlert(data) {
        const emailTo = process.env.EMAIL_TO;
        const emailFrom = process.env.EMAIL_FROM;

        if (!emailTo || !emailFrom) {
            console.error('Email configuration missing. Please set EMAIL_TO and EMAIL_FROM in .env file');
            return;
        }

        const subject = `[${data.alertType}] Endpoint Alert - ${data.endpointName}`;
        
        let htmlContent = `
            <h2>Endpoint Monitoring Alert</h2>
            <table style="border-collapse: collapse; width: 100%; margin: 20px 0;">
                <tr style="background-color: #f2f2f2;">
                    <td style="padding: 10px; border: 1px solid #ddd;"><strong>Alert Type:</strong></td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${data.alertType}</td>
                </tr>
                <tr>
                    <td style="padding: 10px; border: 1px solid #ddd;"><strong>Endpoint Name:</strong></td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${data.endpointName}</td>
                </tr>
                <tr style="background-color: #f2f2f2;">
                    <td style="padding: 10px; border: 1px solid #ddd;"><strong>Timestamp:</strong></td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${data.timestamp}</td>
                </tr>
                <tr>
                    <td style="padding: 10px; border: 1px solid #ddd;"><strong>Endpoint URL:</strong></td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${data.endpoint}</td>
                </tr>
                <tr style="background-color: #f2f2f2;">
                    <td style="padding: 10px; border: 1px solid #ddd;"><strong>Status Code:</strong></td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${data.statusCode}</td>
                </tr>
                <tr>
                    <td style="padding: 10px; border: 1px solid #ddd;"><strong>Status Text:</strong></td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${data.statusText}</td>
                </tr>
                <tr style="background-color: #f2f2f2;">
                    <td style="padding: 10px; border: 1px solid #ddd;"><strong>Response Time:</strong></td>
                    <td style="padding: 10px; border: 1px solid #ddd;">${data.responseTime}ms</td>
                </tr>
            </table>
        `;

        if (data.responseData) {
            htmlContent += `
                <h3>Response Data:</h3>
                <pre style="background-color: #f9f9f9; padding: 10px; border: 1px solid #ddd; overflow-x: auto;">
                    ${JSON.stringify(data.responseData, null, 2)}
                </pre>
            `;
        }

        if (data.error) {
            htmlContent += `
                <h3>Error Details:</h3>
                <pre style="background-color: #ffe6e6; padding: 10px; border: 1px solid #ff9999; overflow-x: auto;">
                    ${data.error}
                </pre>
            `;
        }

        const mailOptions = {
            from: emailFrom,
            to: emailTo,
            subject: subject,
            html: htmlContent
        };

        try {
            await this.transporter.sendMail(mailOptions);
            console.log(`[${data.timestamp}] Email alert sent successfully to ${emailTo} for ${data.endpointName}`);
        } catch (error) {
            console.error(`[${data.timestamp}] Failed to send email alert for ${data.endpointName}:`, error.message);
        }
    }

    async startMonitoring(intervalMs = 60000) { // Default: check every minute
        console.log('Starting multi-endpoint monitoring...');
        console.log(`Number of endpoints: ${this.endpoints.length}`);
        this.endpoints.forEach((endpoint, index) => {
            console.log(`  ${index + 1}. ${endpoint.name}: ${endpoint.url}`);
        });
        console.log(`Check interval: ${intervalMs}ms`);
        console.log(`Email alerts: ${process.env.EMAIL_TO || 'Not configured'}`);
        console.log('---');

        // Initial check
        await this.checkAllEndpoints();

        // Set up periodic monitoring
        setInterval(async () => {
            await this.checkAllEndpoints();
        }, intervalMs);
    }
}

// Main execution
async function main() {
    const monitor = new EndpointMonitor();
    
    // Check if running as a one-time check or continuous monitoring
    const args = process.argv.slice(2);
    
    if (args.includes('--once')) {
        // Single check
        await monitor.checkAllEndpoints();
        process.exit(0);
    } else {
        // Continuous monitoring
        const interval = args.find(arg => arg.startsWith('--interval='));
        const intervalMs = interval ? parseInt(interval.split('=')[1]) : 60000;
        
        await monitor.startMonitoring(intervalMs);
    }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\nShutting down endpoint monitor...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\nShutting down endpoint monitor...');
    process.exit(0);
});

// Run the application
if (require.main === module) {
    main().catch(error => {
        console.error('Application error:', error);
        process.exit(1);
    });
}

module.exports = EndpointMonitor; 