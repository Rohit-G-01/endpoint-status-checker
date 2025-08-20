require('dotenv').config();
const nodemailer = require('nodemailer');

async function testEmail() {
    console.log('Testing email configuration...\n');
    
    // Check environment variables
    console.log('Email Configuration:');
    console.log(`Host: ${process.env.EMAIL_HOST}`);
    console.log(`Port: ${process.env.EMAIL_PORT}`);
    console.log(`User: ${process.env.EMAIL_USER}`);
    console.log(`From: ${process.env.EMAIL_FROM}`);
    console.log(`To: ${process.env.EMAIL_TO}`);
    console.log(`Password: ${process.env.EMAIL_PASS ? '***SET***' : 'NOT SET'}\n`);

    if (!process.env.EMAIL_PASS) {
        console.error('❌ EMAIL_PASS is not set in .env file');
        return;
    }

    // Create transporter
    const transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: process.env.EMAIL_PORT,
        secure: false, // true for 465, false for other ports
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
        }
    });

    // Verify connection
    try {
        console.log('Testing SMTP connection...');
        await transporter.verify();
        console.log('✅ SMTP connection successful!\n');
    } catch (error) {
        console.error('❌ SMTP connection failed:', error.message);
        
        if (error.message.includes('Invalid login')) {
            console.log('\n🔧 This usually means you need to:');
            console.log('1. Enable 2-Factor Authentication on your Gmail account');
            console.log('2. Generate an App Password:');
            console.log('   - Go to https://myaccount.google.com/apppasswords');
            console.log('   - Select "Mail" and your device');
            console.log('   - Copy the generated 16-character password');
            console.log('   - Update EMAIL_PASS in your .env file');
        }
        return;
    }

    // Send test email
    try {
        console.log('Sending test email...');
        const mailOptions = {
            from: process.env.EMAIL_FROM,
            to: process.env.EMAIL_TO,
            subject: 'Test Email - Endpoint Monitor',
            html: `
                <h2>Email Test Successful!</h2>
                <p>This is a test email from your endpoint monitoring system.</p>
                <p><strong>Timestamp:</strong> ${new Date().toISOString()}</p>
                <p>If you received this email, your email configuration is working correctly.</p>
            `
        };

        const info = await transporter.sendMail(mailOptions);
        console.log('✅ Test email sent successfully!');
        console.log(`Message ID: ${info.messageId}`);
        console.log(`Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
        
    } catch (error) {
        console.error('❌ Failed to send test email:', error.message);
    }
}

testEmail().catch(console.error); 